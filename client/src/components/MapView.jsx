import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

const icon = (type) => L.divIcon({ className: '', html: `<span style="display:block;width:16px;height:16px;border:2px solid #231F20;background:${type === 'found' ? '#C84B31' : '#FAF6F0'}"></span>`, iconSize: [16, 16], iconAnchor: [8, 8] });
const TILES = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const ATTR = '<a href="https://www.openstreetmap.org/copyright">&copy; OpenStreetMap contributors</a>';

export default function MapView({ items = [], onSelect, height = 420, center = [17.385, 78.4867], zoom = 11, label = 'Map of reports' }) {
  const el = useRef(null);
  const map = useRef(null);
  const layer = useRef(null);
  useEffect(() => {
    map.current = L.map(el.current, { scrollWheelZoom: false }).setView(center, zoom);
    L.tileLayer(TILES, { attribution: ATTR, maxZoom: 18 }).addTo(map.current);
    layer.current = L.layerGroup().addTo(map.current);
    return () => map.current.remove();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    layer.current.clearLayers();
    const pts = [];
    items.forEach((it) => {
      if (it.location?.lat == null) return;
      const ll = [it.location.lat, it.location.lng];
      pts.push(ll);
      L.circle(ll, { radius: 700, color: '#C84B31', weight: 1, fillOpacity: 0.08 }).addTo(layer.current);
      L.marker(ll, { icon: icon(it.type), title: `${it.title} (${it.type})`, keyboard: true }).addTo(layer.current).on('click', () => onSelect?.(it));
    });
    if (pts.length) map.current.fitBounds(pts, { padding: [40, 40], maxZoom: 14, animate: false });
  }, [items, onSelect]);
  return <div ref={el} style={{ height }} className="box w-full" role="region" aria-label={`${label}. A list view with the same information is available.`} />;
}
