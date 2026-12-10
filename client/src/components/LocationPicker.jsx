import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { LocateFixed } from 'lucide-react';

/** Click-to-place map plus numeric fields so the map is never the only way to enter a location. */
export default function LocationPicker({ value, onChange }) {
  const el = useRef(null);
  const map = useRef(null);
  const marker = useRef(null);
  const cb = useRef(onChange);
  cb.current = onChange;
  useEffect(() => {
    const start = value?.lat != null ? [value.lat, value.lng] : [17.385, 78.4867];
    map.current = L.map(el.current, { scrollWheelZoom: false }).setView(start, value?.lat != null ? 14 : 11);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '<a href="https://www.openstreetmap.org/copyright">&copy; OpenStreetMap contributors</a>',
      maxZoom: 18,
    }).addTo(map.current);
    map.current.on('click', (e) => cb.current({ lat: +e.latlng.lat.toFixed(5), lng: +e.latlng.lng.toFixed(5) }));
    return () => map.current.remove();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (value?.lat == null) return;
    const ll = [value.lat, value.lng];
    if (!marker.current) marker.current = L.marker(ll, { icon: L.divIcon({ className: '', html: '<span style="display:block;width:18px;height:18px;border:2px solid #231F20;background:#C84B31"></span>', iconSize: [18, 18], iconAnchor: [9, 9] }) }).addTo(map.current);
    else marker.current.setLatLng(ll);
    map.current.panTo(ll, { animate: false });
  }, [value?.lat, value?.lng]);
  const locate = () => navigator.geolocation?.getCurrentPosition((p) => onChange({ lat: +p.coords.latitude.toFixed(5), lng: +p.coords.longitude.toFixed(5) }));
  return (
    <div>
      <div ref={el} className="box h-72 w-full" role="application" aria-label="Location map. Click to place a marker, or use the latitude and longitude fields below." />
      <div className="grid grid-cols-2 gap-3 mt-3">
        <label className="block"><span className="label">Latitude</span><input className="field mt-1" type="number" step="any" min="-90" max="90" value={value?.lat ?? ''} onChange={(e) => onChange({ lat: e.target.value === '' ? null : Number(e.target.value), lng: value?.lng ?? null })} /></label>
        <label className="block"><span className="label">Longitude</span><input className="field mt-1" type="number" step="any" min="-180" max="180" value={value?.lng ?? ''} onChange={(e) => onChange({ lng: e.target.value === '' ? null : Number(e.target.value), lat: value?.lat ?? null })} /></label>
      </div>
      <button type="button" onClick={locate} className="link-u text-sm mt-3 inline-flex items-center gap-2"><LocateFixed size={16} aria-hidden="true" /> Use my current location</button>
    </div>
  );
}
