import { useRef, useEffect } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
export default function PinMap({ points, onPick }) {
  const ref = useRef();
  useEffect(() => {
    const m = L.map(ref.current, {
      scrollWheelZoom: false,
      zoomAnimation: false,
    }).setView([31.52, 74.34], 12);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution:
        '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      maxZoom: 19,
    }).addTo(m);
    const locs = points.map(({ lat, lng, title, address, id }, i) => {
      const el = document.createElement(id ? "a" : "span");
      el.textContent = (title || "") + " " + (address || "");
      if (id) el.href = "/food/" + id;
      L.circleMarker([lat, lng], {
        radius: 10,
        color: "white",
        fillOpacity: 1,
        fillColor: i ? "#0b4661" : "#039664",
      })
        .addTo(m)
        .bindPopup(el);
      return [lat, lng];
    });
    if (locs.length)
      m.fitBounds(locs, { padding: [30, 30], maxZoom: 14, animate: false });
    if (onPick)
      m.on("click", (e) =>
        onPick({
          lat: +e.latlng.lat.toFixed(6),
          lng: +e.latlng.lng.toFixed(6),
        }),
      );
    return () => m.remove();
  }, [JSON.stringify(points)]);
  return <div className="map" ref={ref} />;
}
