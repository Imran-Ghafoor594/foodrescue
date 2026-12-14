import axios from "axios";
import {
  createContext,
  useContext,
  useState,
  useEffect,
  lazy,
  Suspense,
} from "react";
import { Link } from "react-router-dom";
import { HeartHandshake, Clock, MapPin } from "lucide-react";
export const host = import.meta.env.VITE_SERVER_URL || "http://localhost:4000";
export const api = axios.create({
  baseURL: host + "/api",
  withCredentials: true,
});
export const Context = createContext(null);
export const useApp = () => useContext(Context);
export const file = (id) => host + "/api/files/" + id;
export function useData(url) {
  const { tick } = useApp(),
    [state, set] = useState({});
  useEffect(() => {
    if (!url) return;
    let live = true;
    api
      .get(url)
      .then(({ data }) => live && set({ url, data }))
      .catch(
        (e) =>
          live &&
          set({ url, error: e.response?.data?.error || "Could not connect" }),
      );
    return () => {
      live = false;
    };
  }, [url, tick]);
  return state.url === url ? state : {};
}
export const time = (v) =>
  new Date(v).toLocaleString("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
  });
export const local = (v) => {
  const d = new Date(v);
  return new Date(+d - d.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
};
export const label = (s) => s.toLowerCase().replaceAll("_", " ");
export function Logo() {
  return (
    <Link to="/" className="logo">
      <HeartHandshake size={33} strokeWidth={2.4} />
      Food<span>Rescue</span>
    </Link>
  );
}
export function Loading({ error }) {
  return error ? (
    <p role="alert">{error}</p>
  ) : (
    <div
      className="animate-pulse h-28 bg-slate-200 rounded-xl"
      aria-label="Loading"
    />
  );
}
const MapView = lazy(() => import("./PinMap"));
export function PinMap(props) {
  return (
    <Suspense fallback={<Loading />}>
      <MapView {...props} />
    </Suspense>
  );
}
export function Location({ initial }) {
  const [p, set] = useState({
    lat: initial?.lat ?? 31.52,
    lng: initial?.lng ?? 74.34,
  });
  return (
    <div className="wide">
      <PinMap points={[p]} onPick={set} />
      <small>
        Tap to place the pin · {p.lat}, {p.lng}
      </small>
      <input type="hidden" name="lat" value={p.lat} />
      <input type="hidden" name="lng" value={p.lng} />
    </div>
  );
}
export function Field({
  name,
  title,
  type = "text",
  value,
  options,
  required = true,
  ...rest
}) {
  const props = { name, defaultValue: value, required, ...rest };
  return (
    <label>
      {type === "checkbox" ? (
        <input
          type={type}
          name={name}
          defaultChecked={value}
          required={required}
        />
      ) : null}
      {title || name}
      {options ? (
        <select {...props}>
          {options.map((x) => (
            <option key={x.id ?? x} value={x.id ?? x}>
              {x.name ?? x}
            </option>
          ))}
        </select>
      ) : type === "checkbox" ? null : type === "textarea" ? (
        <textarea {...props} />
      ) : (
        <input type={type} {...props} />
      )}
    </label>
  );
}
export function FileField({ document = false }) {
  return (
    <Field
      title={
        (document ? "Verification document (PDF or image)" : "Optional photo") +
        " · max 5 MB"
      }
      name="file"
      type="file"
      required={document}
      accept={document ? ".jpg,.jpeg,.png,.pdf" : ".jpg,.jpeg,.png"}
    />
  );
}
export async function formData(form, kind) {
  const { file, ...data } = Object.fromEntries(new FormData(form));
  if (file?.size) {
    const body = new FormData();
    body.append("file", file);
    data[kind] = (await api.post("/files/" + kind, body)).data.id;
  }
  return data;
}
export function Cards({ rows }) {
  return (
    <div className="cards">
      {rows.map((d) => (
        <Link to={"/food/" + d.id} className="card food" key={d.id}>
          <img alt="" src={photo(d)} />
          <div className="pad">
            <div className="line">
              <span className="tag">{d.category.name}</span>
              <b>
                {d.remaining} {d.unit}
              </b>
            </div>
            <h3>{d.title}</h3>
            <p>
              <MapPin />
              {d.address}
            </p>
            <p>
              <Clock />
              Collect by {time(d.deadline)}
            </p>
          </div>
        </Link>
      ))}
    </div>
  );
}
export const photo = (d) =>
  d.image
    ? file(d.image)
    : { Bakery: "/bread.jpg", "Prepared meals": "/salad.jpg" }[
        d.category.name
      ] || "/market.jpg";
export function Pager({ page, set, count }) {
  return (
    <div className="row mt-5">
      <button
        className="light"
        disabled={page === 1}
        onClick={() => set(page - 1)}
      >
        Previous
      </button>
      {page}
      <button
        className="light"
        disabled={count < 25}
        onClick={() => set(page + 1)}
      >
        Next
      </button>
    </div>
  );
}
