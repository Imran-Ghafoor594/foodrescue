import { useParams, useNavigate } from "react-router-dom";
import {
  Field,
  FileField,
  Location,
  formData,
  local,
  useApp,
  useData,
  api,
  Loading,
  file,
  label,
} from "./common";
export function Profile() {
  const { user: u, run, refresh } = useApp(),
    o = u.org;
  return (
    <>
      <h2>Profile</h2>
      <p>
        {u.email} · {u.role}
      </p>
      <form
        className="card pad"
        onSubmit={(e) => {
          e.preventDefault();
          const f = e.target;
          run(async () => {
            const data = await formData(f);
            if (u.role === "VOLUNTEER") data.available = !!data.available;
            await api.patch("/profile", data);
            await refresh();
          });
        }}
      >
        <Field name="name" value={u.name} />
        <Field name="phone" value={u.phone} pattern="[+0-9 \-]{7,20}" />
        {u.role === "VOLUNTEER" && (
          <Field
            name="available"
            type="checkbox"
            value={u.available}
            required={false}
            title="Available for pickups"
          />
        )}
        <button>Save profile</button>
      </form>
      {["DONOR", "NGO"].includes(u.role) && (
        <>
          <h3>
            {o?.name || "Organization verification"}{" "}
            {o && <span className="tag">{label(o.status)}</span>}
          </h3>
          {o && (
            <p>
              {o.address} · {o.license}{" "}
              {o.document !== "sample" && (
                <a className="more" href={file(o.document)} target="_blank">
                  View document
                </a>
              )}
            </p>
          )}
          {!o || o.status === "REJECTED" ? (
            <form
              className="card pad"
              onSubmit={(e) => {
                e.preventDefault();
                const f = e.target;
                run(async () => {
                  await api.post(
                    "/organizations",
                    await formData(f, "document"),
                  );
                  await refresh();
                });
              }}
            >
              <Field name="name" title="Organization name" value={o?.name} />
              <Field
                name="license"
                title="Registration or license number"
                value={o?.license}
              />
              <Field
                name="address"
                title="Address in Lahore"
                value={o?.address}
              />
              <Location initial={o} />
              <FileField document />
              <button>Submit for review</button>
            </form>
          ) : (
            o.status === "PENDING" && (
              <p>
                Awaiting administrator review. We’ll notify you of the decision.
              </p>
            )
          )}
        </>
      )}
    </>
  );
}
export function Listing() {
  const { id } = useParams(),
    { user, run } = useApp(),
    go = useNavigate(),
    cats = useData("/categories"),
    { data: d, error } = useData(id && "/donations/" + id);
  if (!cats.data || (id && !d)) return <Loading error={error || cats.error} />;
  return (
    <>
      <h2>{id ? "Edit donation" : "Donate food"}</h2>
      <form
        className="card pad gridform"
        onSubmit={(e) => {
          e.preventDefault();
          const f = e.target;
          run(async () => {
            const data = await formData(f, "image");
            if (!data.image && d?.image) data.image = d.image;
            for (const key of ["prepared", "deadline", "expiry"])
              data[key] = new Date(data[key]).toISOString();
            data.declared = !!data.declared;
            const res = id
              ? await api.patch("/donations/" + id, data)
              : await api.post("/donations", data);
            go("/food/" + res.data.id);
          });
        }}
      >
        <Field name="title" value={d?.title} />
        <Field
          name="categoryId"
          title="Category"
          options={cats.data}
          value={d?.categoryId}
        />
        <Field name="quantity" type="number" min="1" value={d?.quantity} />
        <Field
          name="unit"
          options={["KG", "GRAM", "LITER", "PACK", "ITEM"]}
          value={d?.unit}
        />
        <Field name="description" value={d?.description} />
        <Field name="storage" title="Storage instructions" value={d?.storage} />
        <Field name="allergens" value={d?.allergens} />
        {["prepared", "deadline", "expiry"].map((k, i) => (
          <Field
            key={k}
            name={k}
            title={["Prepared at", "Collection deadline", "Use by"][i]}
            type="datetime-local"
            value={d ? local(d[k]) : i ? undefined : local(Date.now())}
          />
        ))}
        <Field
          name="address"
          title="Public pickup address"
          value={d?.address || user.org?.address}
        />
        <FileField />
        <Location initial={d || user.org} />
        <div className="wide">
          <Field
            type="checkbox"
            name="declared"
            title="I confirm this food is suitable for donation and the storage and allergen details are accurate."
          />
        </div>
        <button>{id ? "Save changes" : "Publish donation"}</button>
      </form>
    </>
  );
}
