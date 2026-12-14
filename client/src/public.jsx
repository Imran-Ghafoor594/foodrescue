import { useState } from "react";
import {
  Link,
  NavLink,
  useParams,
  useNavigate,
  useSearchParams,
} from "react-router-dom";
import {
  ArrowRight,
  ArrowUpRight,
  MapPin,
  ShieldCheck,
  PackageOpen,
  Truck,
  HandHeart,
  Users,
  Menu,
  Leaf,
  HeartHandshake,
  Map,
} from "lucide-react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  useApp,
  api,
  useData,
  Field,
  Logo,
  Cards,
  Loading,
  Pager,
  PinMap,
  photo,
  time,
  label,
} from "./common";
export function Header() {
  const { user } = useApp(),
    [show, set] = useState(false);
  return (
    <header>
      <div className="wrap line">
        <Logo />
        <button className="mobile" aria-label="Menu" onClick={() => set(!show)}>
          <Menu />
        </button>
        <nav className={show ? "show" : ""} onClick={() => set(false)}>
          <NavLink to="/">Home</NavLink>
          <NavLink to="/browse">Available food</NavLink>
          <NavLink to="/how">How it works</NavLink>
          <NavLink to="/about">About us</NavLink>
        </nav>
        <div className="row">
          {user ? (
            <Link className="btn" to="/app">
              Dashboard <ArrowUpRight />
            </Link>
          ) : (
            <>
              <Link to="/login">Log in</Link>
              <Link className="btn" to="/register">
                Get started <ArrowRight />
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
export function Footer() {
  return (
    <footer>
      <div className="wrap">
        <Logo />
        <div className="row my-5">
          <Link to="/about">About</Link>
          <Link to="/how">How it works</Link>
          <Link to="/support">Contact & support</Link>
          <Link to="/privacy">Privacy</Link>
          <Link to="/terms">Terms</Link>
        </div>
        <small>Lahore, Pakistan · Free food redistribution</small>
      </div>
    </footer>
  );
}
export function Home() {
  const { data: stats } = useData("/impact"),
    { data, error } = useData("/donations"),
    { user } = useApp();
  return (
    <>
      <section className="hero">
        <div className="wrap">
          <span className="pill">
            <MapPin size={16} /> Lahore, Pakistan
          </span>
          <h1>
            Turning Surplus
            <br />
            Food Into
            <br />
            <em>Shared Hope.</em>
          </h1>
          <p>
            Connect surplus food from local businesses with verified NGOs and
            volunteers across Lahore. Together, we can feed more people and
            waste less.
          </p>
          <div className="row">
            <Link
              className="btn"
              to={
                user
                  ? user.role === "DONOR"
                    ? "/app/new"
                    : "/app"
                  : "/register?role=DONOR"
              }
            >
              <HandHeart />
              Donate Food
            </Link>
            <Link
              className="btn outline"
              to={user ? "/app" : "/register?role=NGO"}
            >
              Join as NGO <ArrowUpRight />
            </Link>
          </div>
        </div>
      </section>
      <div className="impact">
        <div className="wrap">
          {[
            [PackageOpen, "donations", "Food donations"],
            [ShieldCheck, "ngos", "Verified NGOs"],
            [Truck, "deliveries", "Confirmed deliveries"],
            [Users, "distributions", "Distributions"],
          ].map(([Icon, key, title]) => (
            <div key={key}>
              <i>
                <Icon />
              </i>
              <div>
                <strong>{stats?.[key] ?? "–"}</strong>
                {title}
              </div>
            </div>
          ))}
          {stats?.demo && <small>Demo data</small>}
        </div>
      </div>
      <section className="wrap section">
        <div className="eyebrow">
          <span /> Available now
        </div>
        <div className="line">
          <h2>Food ready for pickup</h2>
          <Link className="more" to="/browse">
            View all <ArrowRight />
          </Link>
        </div>
        {!data ? (
          <Loading error={error} />
        ) : data.length ? (
          <Cards rows={data.slice(0, 3)} />
        ) : (
          <p>No food available right now.</p>
        )}
      </section>
      <How />
      <section className="wrap section">
        <h2>A local network of care</h2>
        <p>
          Donors can track each handover. NGOs can reserve only what they need
          and record how much reaches their community. Administrators review
          organization documents before enabling donations or claims.
        </p>
        <blockquote>
          “We can split a large donation with another kitchen and still see
          exactly what’s on the way.”
          <small>Illustrative testimonial · Demo NGO coordinator</small>
        </blockquote>
        <Link className="btn" to={user ? "/app" : "/register?role=VOLUNTEER"}>
          Volunteer with us <ArrowRight />
        </Link>
      </section>
    </>
  );
}
export function How() {
  return (
    <section className="tint">
      <div className="wrap section">
        <h2>How it works</h2>
        <div className="cards">
          {[
            [
              Leaf,
              "List surplus",
              "Verified businesses share quantities, allergens and a collection deadline.",
            ],
            [
              HeartHandshake,
              "Reserve food",
              "A verified NGO claims a portion and requests a volunteer.",
            ],
            [
              Truck,
              "Deliver and distribute",
              "A volunteer collects and delivers. The NGO confirms receipt and logs each distribution.",
            ],
          ].map(([Icon, title, text]) => (
            <article key={title}>
              <Icon />
              <h3>{title}</h3>
              {text}
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
export function Browse() {
  const [filters, set] = useState({}),
    [page, go] = useState(1),
    [map, toggle] = useState(false);
  const { data, error } = useData(
      "/donations?" + new URLSearchParams({ ...filters, page }),
    ),
    cats = useData("/categories");
  return (
    <>
      <div className="line">
        <h2>Available food</h2>
        <button className="light" onClick={() => toggle(!map)}>
          <Map />
          {map ? "Cards" : "Map view"}
        </button>
      </div>
      <form
        className="filters"
        onSubmit={(e) => {
          e.preventDefault();
          const p = Object.fromEntries(new FormData(e.target));
          if (p.before) p.before = new Date(p.before).toISOString();
          set(p);
          go(1);
        }}
      >
        <input aria-label="Food" placeholder="Search food" name="q" />
        <input aria-label="Area" placeholder="Area in Lahore" name="area" />
        <select aria-label="Category" name="category">
          <option value="">All categories</option>
          {cats.data?.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <label>
          Deadline before
          <input type="datetime-local" name="before" />
        </label>
        <button>Search</button>
      </form>
      {!data ? (
        <Loading error={error} />
      ) : (
        <>
          {!data.length ? (
            <p>No matching donations.</p>
          ) : map ? (
            <PinMap points={data} />
          ) : (
            <Cards rows={data} />
          )}
          <Pager page={page} set={go} count={data.length} />
        </>
      )}
    </>
  );
}
export function Details() {
  const { id } = useParams(),
    { data: d, error } = useData("/donations/" + id),
    { user, run } = useApp(),
    go = useNavigate();
  if (!d) return <Loading error={error} />;
  return (
    <div className="split">
      <div>
        <img className="cover" src={photo(d)} alt="" />
        <PinMap points={[d]} />
        <p>
          {d.address} · {d.lat}, {d.lng}
        </p>
      </div>
      <div>
        <span className="tag">{label(d.status)}</span>
        <h2>{d.title}</h2>
        <h3>
          {d.donor.name} · {d.category.name}
        </h3>
        <p>{d.description}</p>
        <p>
          Prepared {time(d.prepared)}
          <br />
          Collect by {time(d.deadline)}
          <br />
          Use by {time(d.expiry)}
        </p>
        <p>
          Storage · {d.storage}
          <br />
          Allergens · {d.allergens}
        </p>
        <small>
          Donor declared suitable. Organization review does not certify food
          safety. Check condition before acceptance.{" "}
          {d.image ? "" : "Photo illustrates the category."}
        </small>
        {["AVAILABLE", "PARTIALLY_CLAIMED"].includes(d.status) && (
          <>
            <h3>
              {d.remaining} of {d.quantity} {d.unit} available
            </h3>
            {user?.role === "NGO" && user.org?.status === "APPROVED" ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const quantity = e.target.quantity.value;
                  run(async () => {
                    const c = await api.post("/donations/" + id + "/claims", {
                      quantity,
                    });
                    go("/app/claim/" + c.data.id);
                  });
                }}
              >
                <Field
                  name="quantity"
                  type="number"
                  min="1"
                  max={d.remaining}
                  value={d.remaining}
                />
                <button>Claim food</button>
              </form>
            ) : !user ? (
              <Link to="/login" className="btn">
                Log in to claim
              </Link>
            ) : (
              <p>Only approved NGOs can reserve food.</p>
            )}
          </>
        )}
        {user?.orgId === d.donorId && d.status === "AVAILABLE" && (
          <div className="row">
            <Link className="btn" to={"/app/edit/" + id}>
              Edit listing
            </Link>
            <button
              className="light"
              onClick={() =>
                confirm("Cancel listing?") &&
                run(() => api.delete("/donations/" + id))
              }
            >
              Cancel listing
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
export function Auth({ signup }) {
  const [params] = useSearchParams(),
    { run, refresh } = useApp(),
    go = useNavigate();
  const schema = z.object({
    email: z.string().email(),
    password: z.string().min(10).max(72),
    ...(signup
      ? {
          name: z.string().trim().min(1),
          phone: z
            .string()
            .regex(/^\+?[\d -]{7,20}$/, "Enter a valid phone number"),
          role: z.string(),
        }
      : {}),
  });
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({ resolver: zodResolver(schema) });
  return (
    <div className="center card pad">
      <h2>{signup ? "Join FoodRescue" : "Welcome back"}</h2>
      <form
        noValidate
        onSubmit={handleSubmit((data) =>
          run(async () => {
            await api.post("/auth/" + (signup ? "register" : "login"), data);
            await refresh();
            go("/app");
          }),
        )}
      >
        {signup && (
          <label>
            Account type
            <select
              defaultValue={params.get("role") || "DONOR"}
              {...register("role")}
            >
              <option value="DONOR">Food donor</option>
              <option>NGO</option>
              <option value="VOLUNTEER">Volunteer</option>
            </select>
          </label>
        )}
        {(signup
          ? ["name", "phone", "email", "password"]
          : ["email", "password"]
        ).map((k) => (
          <label key={k}>
            {k}
            <input
              {...register(k)}
              type={["email", "password"].includes(k) ? k : "text"}
            />
            {errors[k] && <small role="alert">{errors[k].message}</small>}
          </label>
        ))}
        <button>{signup ? "Create account" : "Log in"}</button>
      </form>
      <Link className="more" to={signup ? "/login" : "/register"}>
        {signup ? "Already registered? Log in" : "Create an account"}
      </Link>
    </div>
  );
}
export function Info({ page }) {
  const { user, run } = useApp();
  const [title, content] = {
    about: [
      "About FoodRescue",
      "FoodRescue connects Lahore food businesses, NGOs and volunteers to redirect surplus food to local communities. Donations are free. We track receipt and distribution separately so partners can see what still needs to reach people.",
    ],
    privacy: [
      "Privacy policy",
      "We store contact details, organization documents, listing locations, proof uploads and activity records for coordination and review. Listing addresses and images are public. Volunteers can see destinations for eligible tasks. Admins can review private files. Configured uploads use Cloudinary and maps load from OpenStreetMap. Contact support for access or deletion requests.",
    ],
    terms: [
      "Terms and conditions",
      "Offer only suitable food, disclose allergens and follow local requirements. Never distribute unsafe or expired food. Organization verification is not Punjab Food Authority certification. No sales or fees are allowed. Report concerns to support with the listing ID.",
    ],
    support: [
      "Contact & support",
      "Send a message to the FoodRescue administrators. For a listing issue, include its ID. Do not include passwords or sensitive beneficiary information.",
    ],
  }[page];
  return (
    <div className="center">
      <h2>{title}</h2>
      <p>{content}</p>
      {page === "support" &&
        (user ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const f = e.target;
              run(async () => {
                await api.post("/reports", { message: f.message.value });
                f.reset();
              });
            }}
          >
            <Field name="message" type="textarea" maxLength="500" />
            <button>Send report</button>
          </form>
        ) : (
          <Link className="btn" to="/login">
            Log in for support
          </Link>
        ))}
    </div>
  );
}
