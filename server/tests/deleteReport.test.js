import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import request from 'supertest';
import { v2 as cloudinary } from 'cloudinary';
import { createApp } from '../app.js';
import { config } from '../config.js';
import Item from '../models/Item.js';
import User from '../models/User.js';
import Match from '../models/Match.js';
import Recovery from '../models/Recovery.js';
import VerificationSession from '../models/VerificationSession.js';
import AgentRun from '../models/AgentRun.js';
import Notification from '../models/Notification.js';
import ReportAsset from '../models/ReportAsset.js';
import { attachReportAssets } from '../services/reportAssets.js';

const owner = 'a'.repeat(24);
const stranger = 'b'.repeat(24);
const itemId = 'c'.repeat(24);
const partnerId = 'd'.repeat(24);
const matchId = 'e'.repeat(24);
const verificationId = 'f'.repeat(24);
const session = {};
const csrf = 'test-csrf';
const app = createApp();
const originalCloud = { ...config.cloudinary };
const item = { _id: itemId, owner, title: 'Test wallet', caseNo: 'RT-TEST', status: 'matched', images: [] };
const match = { _id: matchId, lostItem: itemId, foundItem: partnerId };
const query = (value) => ({ select() { return this; }, session() { return this; }, then(resolve, reject) { return Promise.resolve(value).then(resolve, reject); } });

function remove(id, user, withCsrf = true) {
  const cookie = [`csrf=${csrf}`];
  if (user) cookie.push(`rt_token=${jwt.sign({ sub: user }, config.jwtSecret)}`);
  const req = request(app).delete(`/api/items/${id}`).set('Cookie', cookie);
  return withCsrf ? req.set('x-csrf-token', csrf) : req;
}

beforeEach(() => {
  Object.assign(config.cloudinary, { enabled: true, cloudName: 'retrace-test' });
  vi.spyOn(mongoose.connection, 'transaction').mockImplementation(async (work) => work(session));
  vi.spyOn(User, 'findById').mockImplementation(async (id) => ({ _id: id }));
  vi.spyOn(Item, 'findOneAndDelete').mockImplementation((filter) => query(filter._id === itemId && filter.owner === owner ? { ...item } : null));
  vi.spyOn(Item, 'exists').mockImplementation(() => query(null));
  vi.spyOn(Item, 'updateOne').mockResolvedValue({ matchedCount: 1 });
  vi.spyOn(Item, 'deleteMany').mockResolvedValue({});
  vi.spyOn(Recovery, 'exists').mockImplementation(() => query(null));
  vi.spyOn(Recovery, 'updateMany').mockResolvedValue({});
  vi.spyOn(Match, 'find').mockImplementation(() => query([match]));
  vi.spyOn(Match, 'exists').mockImplementation(() => query(null));
  vi.spyOn(Match, 'deleteMany').mockResolvedValue({});
  vi.spyOn(VerificationSession, 'find').mockImplementation(() => query([{ _id: verificationId }]));
  vi.spyOn(VerificationSession, 'deleteMany').mockResolvedValue({});
  vi.spyOn(Notification, 'deleteMany').mockResolvedValue({});
  vi.spyOn(AgentRun, 'deleteMany').mockResolvedValue({});
  vi.spyOn(ReportAsset, 'find').mockReturnValue({ limit: async () => [] });
  vi.spyOn(ReportAsset, 'findOneAndUpdate').mockResolvedValue({ state: 'live' });
  vi.spyOn(ReportAsset, 'updateOne').mockResolvedValue({});
  vi.spyOn(cloudinary.uploader, 'destroy').mockResolvedValue({ result: 'ok' });
});

afterEach(() => {
  Object.assign(config.cloudinary, originalCloud);
  vi.restoreAllMocks();
});

describe('DELETE /api/items/:id', () => {
  it('requires a valid CSRF token and authenticated user before opening a transaction', async () => {
    expect((await remove(itemId, owner, false)).status).toBe(403);
    expect((await remove(itemId)).status).toBe(401);
    expect(mongoose.connection.transaction).not.toHaveBeenCalled();
  });

  it('validates the ID and confines the delete to the authenticated owner', async () => {
    expect((await remove('invalid', owner)).status).toBe(400);
    expect((await remove(itemId, stranger)).status).toBe(404);
    expect(Item.findOneAndDelete).toHaveBeenCalledTimes(1);
    expect(Item.findOneAndDelete).toHaveBeenCalledWith({ _id: itemId, owner: stranger });
    expect(Match.deleteMany).not.toHaveBeenCalled();
    expect(cloudinary.uploader.destroy).not.toHaveBeenCalled();
  });

  it('rejects deletion when an active recovery exists, even if the report status is stale', async () => {
    Recovery.exists.mockImplementation(() => query({ _id: 'active' }));
    const result = await remove(itemId, owner);
    expect(result.status).toBe(409);
    expect(result.body.code).toBe('active_recovery');
    expect(Recovery.exists).toHaveBeenCalledWith({ $or: [{ lostItem: itemId }, { foundItem: itemId }], status: 'active' });
    expect(Recovery.updateMany).not.toHaveBeenCalled();
    expect(Match.deleteMany).not.toHaveBeenCalled();
    expect(cloudinary.uploader.destroy).not.toHaveBeenCalled();
  });

  it('cleans related records, preserves handover history, and keeps the partner report', async () => {
    expect((await remove(itemId, owner)).body).toEqual({ ok: true });
    expect(Item.findOneAndDelete).toHaveBeenCalledTimes(1);
    expect(Item.findOneAndDelete).toHaveBeenCalledWith({ _id: itemId, owner });
    expect(Item.deleteMany).not.toHaveBeenCalled();
    expect(Match.deleteMany).toHaveBeenCalledWith({ _id: { $in: [matchId] } }, { session });
    expect(VerificationSession.deleteMany).toHaveBeenCalledWith({ _id: { $in: [verificationId] } }, { session });
    expect(AgentRun.deleteMany).toHaveBeenCalledWith({ $or: [{ item: itemId }, { key: { $in: [`notification:${matchId}`, `verification:${matchId}`, `recovery:${verificationId}`] } }] }, { session });
    expect(Notification.deleteMany).toHaveBeenCalledWith({ link: { $in: [`/items/${itemId}`, `/matches/${matchId}`, `/verify/${verificationId}`] } }, { session });
    expect(Recovery.updateMany).toHaveBeenCalledWith({ lostItem: itemId, status: { $ne: 'active' } }, { $set: { lostReport: { caseNo: item.caseNo, title: item.title } } }, { session });
    expect(Item.updateOne).toHaveBeenCalledWith({ _id: partnerId, status: { $in: ['matched', 'verifying'] } }, { $set: { status: 'open' } }, { session });
  });

  it('keeps the partner report in verification if it has another live verifying match', async () => {
    Match.exists.mockImplementation(({ status }) => query(status === 'verifying' ? { _id: 'remaining' } : null));
    expect((await remove(itemId, owner)).status).toBe(200);
    expect(Item.updateOne).toHaveBeenCalledWith(expect.objectContaining({ _id: partnerId }), { $set: { status: 'verifying' } }, { session });
  });
});

describe('report photo cleanup', () => {
  const assetId = `retrace/${'1'.repeat(24)}`;
  const url = `https://res.cloudinary.com/retrace-test/image/upload/v123/${assetId}.webp`;

  it('keeps an asset referenced by another report', async () => {
    Item.findOneAndDelete.mockReturnValue(query({ ...item, images: [{ url, publicId: assetId }] }));
    Item.exists.mockReturnValue(query({ _id: partnerId }));
    expect((await remove(itemId, owner)).status).toBe(200);
    const [{ $or: [idQuery, urlQuery] }] = Item.exists.mock.calls[0];
    expect(idQuery).toEqual({ 'images.publicId': assetId });
    const referencePattern = new RegExp(urlQuery['images.url'].$regex, 'i');
    expect(url).toMatch(referencePattern);
    expect(url.replace('/upload/', '/upload/w_300/').replace('/retrace/', '/%72etrace%2F')).toMatch(referencePattern);
    expect(ReportAsset.updateOne).not.toHaveBeenCalled();
    expect(cloudinary.uploader.destroy).not.toHaveBeenCalled();
  });

  it('queues only an unused managed asset and destroys it after the transaction commits', async () => {
    const otherUrl = url.replace('/retrace-test/', '/another-cloud/');
    Item.findOneAndDelete.mockReturnValue(query({ ...item, images: [{ url }, { url: otherUrl, publicId: assetId }] }));
    ReportAsset.find.mockReturnValue({ limit: async () => [{ _id: assetId }] });
    let committed = false;
    mongoose.connection.transaction.mockImplementation(async (work) => { await work(session); committed = true; });
    cloudinary.uploader.destroy.mockImplementation(async () => {
      expect(committed).toBe(true);
      return { result: 'ok' };
    });

    expect((await remove(itemId, owner)).status).toBe(200);
    expect(ReportAsset.findOneAndUpdate).toHaveBeenCalledTimes(1);
    expect(ReportAsset.updateOne).toHaveBeenCalledWith({ _id: assetId }, { $set: { state: 'pending' } }, { session });
    expect(cloudinary.uploader.destroy).toHaveBeenCalledTimes(1);
    expect(cloudinary.uploader.destroy).toHaveBeenCalledWith(assetId, { resource_type: 'image', invalidate: true, timeout: 5000 });
    expect(ReportAsset.updateOne).toHaveBeenCalledWith({ _id: assetId, state: 'pending' }, { $set: { state: 'deleted' } });
  });

  it('refuses a new attachment once the photo has been queued for deletion', async () => {
    ReportAsset.findOneAndUpdate.mockResolvedValue({ state: 'pending' });
    await expect(attachReportAssets([{ url }], session)).rejects.toMatchObject({ status: 409, code: 'photo_removed' });
  });

  it('keeps cleanup pending if Cloudinary is temporarily unavailable', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    Item.findOneAndDelete.mockReturnValue(query({ ...item, images: [{ url }] }));
    ReportAsset.find.mockReturnValue({ limit: async () => [{ _id: assetId }] });
    cloudinary.uploader.destroy.mockRejectedValue(new Error('network failure'));
    expect((await remove(itemId, owner)).body).toEqual({ ok: true });
    expect(ReportAsset.updateOne).toHaveBeenCalledTimes(1);
    expect(ReportAsset.updateOne).toHaveBeenCalledWith({ _id: assetId }, { $set: { state: 'pending' } }, { session });
    expect(warn).toHaveBeenCalled();
  });
});
