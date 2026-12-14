import { useState } from "react";
import {
  Link,
  NavLink,
  Navigate,
  useParams,
  useNavigate,
} from "react-router-dom";
import {
  Bell,
  LayoutGrid,
  Package,
  UserRound,
  Plus,
  Truck,
  ClipboardList,
  History,
  ShieldCheck,
  LogOut,
  ChartColumn,
  Menu,
  ChevronDown,
  Search,
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import {
  api,
  useData,
  useApp,
  Logo,
  Loading,
  Field,
  FileField,
  formData,
  file,
  time,
  label,
  Pager,
  PinMap,
} from "./common";
import { Browse } from "./public";
import { Profile, Listing } from "./forms";
const links = {
  DONOR: {
    new: "Create donation",
    inventory: "My donations",
    claims: "Incoming claims",
    handover: "Handover",
    history: "Donation history",
  },
  NGO: {
    browse: "Browse food",
    claims: "My claims",
    delivery: "Delivery tracking",
    received: "Record distribution",
    distributed: "Distribution history",
  },
  VOLUNTEER: {
    tasks: "Available tasks",
    claims: "My assignments",
    history: "Activity history",
  },
  ADMIN: {
    users: "Users",
    organizations: "Organizations",
    pending: "Verification requests",
    inventory: "Donations",
    claims: "Claims & pickups",
    volunteers: "Volunteers",
    delivery: "Deliveries",
    distributed: "Distributions",
    reports: "Reports",
    analytics: "Analytics",
    audit: "Audit log",
    settings: "Settings",
  },
};
const icons = {
  overview: LayoutGrid,
  new: Plus,
  inventory: Package,
  history: History,
  profile: UserRound,
  notifications: Bell,
  delivery: Truck,
  analytics: ChartColumn,
  pending: ShieldCheck,
  browse: Search,
};
export function Dashboard() {
  const { user: u, run, refresh } = useApp(),
    { view = "overview" } = useParams(),
    [show, toggle] = useState(false),
    go = useNavigate();
  const notices = useData(u && "/notifications");
  if (!u) return <Navigate to="/login" />;
  const blocked =
    ["DONOR", "NGO"].includes(u.role) && u.org?.status !== "APPROVED";
  const nav = {
    overview: "Overview",
    ...(!blocked && links[u.role]),
    profile: "Profile",
    notifications: "Notifications",
  };
  function logout() {
    run(async () => {
      await api.post("/auth/logout");
      await refresh();
      go("/");
    });
  }
  return (
    <div className="shell">
      <aside className={show ? "show" : ""} onClick={() => toggle(false)}>
        <Logo />
        <small>{u.role} workspace</small>
        {Object.entries(nav).map(([k, name]) => {
          const Icon = icons[k] || ClipboardList;
          return (
            <NavLink key={k} end to={k === "overview" ? "/app" : "/app/" + k}>
              <Icon />
              {name}
            </NavLink>
          );
        })}
        <Link to="/support">Support</Link>
        <button onClick={logout}>
          <LogOut />
          Log out
        </button>
      </aside>
      <div className="workspace">
        <div className="bar">
          <button
            className="mobile light"
            aria-label="Menu"
            onClick={() => toggle(!show)}
          >
            <Menu />
          </button>
          <b>{u.org?.name || u.role}</b>
          <Link
            aria-label="Notifications"
            className="relative ml-auto"
            to="/app/notifications"
          >
            <Bell />
            {notices.data?.some((n) => !n.read) && <span className="dot" />}
          </Link>
          <details>
            <summary>
              {u.name} <ChevronDown />
            </summary>
            <div>
              <Link to="/app/profile">Profile</Link>
              <button onClick={logout}>Log out</button>
            </div>
          </details>
        </div>
        <main key={view}>
          {blocked && !["notifications", "profile"].includes(view) ? (
            <>
              <p>
                Complete organization verification to unlock your workspace.
              </p>
              <Profile />
            </>
          ) : view === "claim" ? (
            <Claim />
          ) : view === "edit" && u.role === "DONOR" ? (
            <Listing />
          ) : !Object.hasOwn(nav, view) ? (
            <Navigate to="/app" />
          ) : view === "overview" || view === "analytics" ? (
            <Overview />
          ) : view === "new" ? (
            <Listing />
          ) : view === "profile" || view === "settings" ? (
            <Profile />
          ) : view === "browse" ? (
            <Browse />
          ) : (
            <Records view={view} title={nav[view]} />
          )}
        </main>
      </div>
    </div>
  );
}
function Overview() {
  const { user } = useApp(),
    { data, error } = useData("/analytics"),
    impact = useData("/impact");
  const [path, title] = Object.entries(links[user.role])[0];
  return (
    <>
      <div className="line">
        <h2>Welcome, {user.name}</h2>
        <Link className="btn" to={"/app/" + path}>
          {title}
        </Link>
      </div>
      {impact.data?.demo && <small>Includes demonstration records</small>}
      {!data ? (
        <Loading error={error} />
      ) : (
        <>
          <div className="metrics">
            {Object.entries(data.counts).map(([k, v]) => (
              <div className="card pad" key={k}>
                {k}
                <strong>{v}</strong>
              </div>
            ))}
          </div>
          <div className="card pad">
            <h3>Listings by month</h3>
            <ResponsiveContainer width="100%" height={210}>
              <BarChart
                data={Object.keys(data.months)
                  .sort()
                  .map((month) => ({ month, listings: data.months[month] }))}
              >
                <CartesianGrid vertical={false} stroke="#edf1f0" />
                <XAxis dataKey="month" />
                <YAxis allowDecimals={false} width={32} />
                <Tooltip />
                <Bar
                  dataKey="listings"
                  fill="#089767"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={58}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <h3>Food quantities</h3>
          {Object.entries(data.totals).map(([unit, t]) => (
            <div className="card pad row" key={unit}>
              <b>{unit}</b>
              {Object.entries(t).map(([key, n]) => (
                <span key={key}>
                  {key} · {n}
                </span>
              ))}
            </div>
          ))}
          {!Object.keys(data.totals).length && <p>No activity yet.</p>}
        </>
      )}
    </>
  );
}
function Records({ view, title }) {
  const { user: u } = useApp(),
    [page, set] = useState(1),
    [q, search] = useState("");
  const history = view === "history" && u.role === "DONOR";
  const admin = [
    "users",
    "organizations",
    "pending",
    "volunteers",
    "reports",
    "audit",
  ].includes(view);
  const endpoint = admin
    ? "admin/" +
      ({ pending: "organizations", volunteers: "users" }[view] || view)
    : history || view === "inventory"
      ? "inventory"
      : view === "notifications"
        ? view
        : "claims";
  const filter =
    { handover: "stage=COLLECTED", received: "stage=RECEIVED" }[view] ||
    view + "=1";
  const { data, error } = useData(
    "/" +
      endpoint +
      "?" +
      filter +
      "&page=" +
      page +
      "&q=" +
      encodeURIComponent(q),
  );
  return (
    <>
      <div className="line">
        <h2>{title}</h2>
        {view !== "notifications" && (
          <input
            type="search"
            placeholder={
              view === "users" || view === "volunteers"
                ? "Search email"
                : "Search"
            }
            onChange={(e) => {
              search(e.target.value);
              set(1);
            }}
          />
        )}
      </div>
      {!data ? (
        <Loading error={error} />
      ) : (
        <>
          {!data.length ? (
            <p>No records here yet.</p>
          ) : (
            <div className="card scroll">
              <table>
                <tbody>
                  {data.map((x) => (
                    <tr key={x.id}>
                      <td>
                        #{x.id}
                        <small>{time(x.createdAt)}</small>
                      </td>
                      <Row x={x} endpoint={endpoint} />
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <Pager page={page} set={set} count={data.length} />
        </>
      )}
    </>
  );
}
function Row({ x, endpoint: e }) {
  const { run } = useApp();
  const patch = (data) =>
    confirm("Confirm this change?") &&
    run(() => api.patch("/" + e + "/" + x.id, data));
  if (e === "notifications")
    return (
      <>
        <td>{x.message}</td>
        <td>
          {x.read ? (
            "Read"
          ) : (
            <button
              onClick={() =>
                run(() => api.patch("/notifications/" + x.id + "/read"))
              }
            >
              Mark read
            </button>
          )}
        </td>
      </>
    );
  if (e === "admin/users")
    return (
      <>
        <td>
          {x.name}
          <small>
            {x.email} · {x.phone}
          </small>
        </td>
        <td>
          {x.role} · {x.active ? "Active" : "Suspended"}
        </td>
        <td>
          {x.role !== "ADMIN" && (
            <button onClick={() => patch({ active: !x.active })}>
              {x.active ? "Suspend" : "Reactivate"}
            </button>
          )}
        </td>
      </>
    );
  if (e === "admin/organizations")
    return (
      <>
        <td>
          {x.name} · {x.type}
          <small>
            {x.address} · {x.license}
          </small>
          {x.document !== "sample" && (
            <a className="more" target="_blank" href={file(x.document)}>
              Review document
            </a>
          )}
        </td>
        <td>{x.status}</td>
        <td>
          {x.status === "PENDING" && (
            <div className="row">
              <button onClick={() => patch({ status: "APPROVED" })}>
                Approve
              </button>
              <button
                className="light"
                onClick={() => patch({ status: "REJECTED" })}
              >
                Reject
              </button>
            </div>
          )}
        </td>
      </>
    );
  if (e === "admin/reports" || e === "admin/audit")
    return (
      <>
        <td>User #{x.userId}</td>
        <td>{x.message || x.action}</td>
        <td>
          {x.message &&
            (x.resolved ? (
              "Resolved"
            ) : (
              <button onClick={() => patch({})}>Resolve</button>
            ))}
        </td>
      </>
    );
  const d = x.donation || x;
  return (
    <>
      <td>
        {d.title}
        <small>
          {x.quantity} {d.unit} · {x.ngo?.name || d.donor.name}
        </small>
      </td>
      <td>
        <span className="tag">{label(x.status)}</span>
      </td>
      <td>
        <Link
          className="more"
          to={x.donation ? "/app/claim/" + x.id : "/food/" + x.id}
        >
          Details →
        </Link>
      </td>
    </>
  );
}
function Claim() {
  const { id } = useParams(),
    { user: u, run } = useApp(),
    go = useNavigate(),
    path = "/claims/" + id,
    { data: c, error } = useData(path);
  if (!c) return <Loading error={error} />;
  const { donation: d, ngo, assignment: a, status } = c,
    delivery = a?.delivery;
  const actions =
    {
      NGO: {
        RESERVED: ["request", "cancel"],
        REQUESTED: ["cancel"],
        DELIVERED: ["receive"],
        RECEIVED: ["distribute"],
      },
      DONOR: { COLLECTED: ["handover"] },
      VOLUNTEER: {
        REQUESTED: ["accept", "decline"],
        ASSIGNED: ["collect"],
        IN_TRANSIT: ["deliver"],
      },
    }[u.role]?.[status] || [];
  const remaining =
    c.quantity - c.distributions.reduce((v, x) => v + x.quantity, 0);
  return (
    <>
      <span className="tag">
        Claim #{id} · {label(status)}
      </span>
      <h2>{d.title}</h2>
      <div className="split">
        <div className="card pad">
          <h3>
            {c.quantity} {d.unit} for {ngo.name}
          </h3>
          <Link className="more" to={"/food/" + d.id}>
            View listing & allergens
          </Link>
          <p>
            Pickup · {d.donor.name}, {d.address}
            <br />
            Collect by {time(d.deadline)}
            <br />
            Use by {time(d.expiry)}
          </p>
          <p>
            Deliver to · {ngo.address}
            <br />
            Volunteer · {a?.volunteer?.name || "Unassigned"}
          </p>
          {delivery &&
            ["collectedAt", "handedAt", "deliveredAt", "receivedAt"].map(
              (k) =>
                delivery[k] && (
                  <small key={k}>
                    {k.replace("At", "")} · {time(delivery[k])}
                  </small>
                ),
            )}
          {delivery &&
            ["ADMIN", "VOLUNTEER"].includes(u.role) &&
            ["pickupProof", "deliveryProof"].map(
              (k) =>
                delivery[k] && (
                  <a
                    className="more"
                    key={k}
                    href={file(delivery[k])}
                    target="_blank"
                  >
                    {k}
                  </a>
                ),
            )}
          {actions.map((action) => (
            <form
              className="my-4"
              key={action}
              onSubmit={(e) => {
                e.preventDefault();
                const f = e.target;
                if (confirm("Confirm " + action + "?"))
                  run(async () => {
                    await api.post(
                      path + "/" + action,
                      await formData(f, "proof"),
                    );
                    if (action === "decline") go("/app/tasks");
                  });
              }}
            >
              {action === "distribute" && (
                <>
                  <Field
                    type="number"
                    name="quantity"
                    title={
                      "Distributed " + d.unit + " · " + remaining + " remaining"
                    }
                    min="1"
                    max={remaining}
                  />
                  <Field type="number" name="beneficiaries" min="1" />
                  <Field name="notes" required={false} />
                </>
              )}
              {["collect", "deliver"].includes(action) && <FileField />}
              <button
                className={
                  ["cancel", "decline"].includes(action) ? "light" : ""
                }
              >
                {
                  {
                    request: "Request pickup",
                    cancel: "Cancel claim",
                    accept: "Accept task",
                    decline: "Decline task",
                    collect: "Confirm collection",
                    handover: "Confirm handover",
                    deliver: "Confirm delivery",
                    receive: "Confirm receipt",
                    distribute: "Record distribution",
                  }[action]
                }
              </button>
            </form>
          ))}
        </div>
        <div>
          <PinMap
            points={[
              { ...d, id: null },
              { ...ngo, id: null, title: ngo.name },
            ]}
          />
          <small>
            Pickup · {d.lat}, {d.lng} / Destination · {ngo.lat}, {ngo.lng}
          </small>
          <h3>Distribution records</h3>
          {!c.distributions.length && <p>No distributions recorded.</p>}
          {c.distributions.map((x) => (
            <p key={x.id}>
              {x.quantity} {d.unit} · {x.beneficiaries} beneficiaries
              <br />
              {x.notes}
              <small>{time(x.createdAt)}</small>
            </p>
          ))}
        </div>
      </div>
    </>
  );
}
