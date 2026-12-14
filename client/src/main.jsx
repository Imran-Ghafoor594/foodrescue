import React, { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import {
  BrowserRouter,
  Routes,
  Route,
  useLocation,
  Navigate,
} from "react-router-dom";
import { io } from "socket.io-client";
import "@fontsource-variable/manrope";
import "./style.css";
import { Context, api, host, Loading } from "./common";
import {
  Header,
  Home,
  Footer,
  How,
  Info,
  Auth,
  Browse,
  Details,
} from "./public";
const Dashboard = React.lazy(() =>
  import("./dashboard").then((m) => ({ default: m.Dashboard })),
);
function Root() {
  const [user, setUser] = useState(),
    [tick, bump] = useState(0),
    [msg, toast] = useState(""),
    [busy, set] = useState(false),
    { pathname } = useLocation();
  async function refresh() {
    try {
      setUser((await api.get("/auth/me")).data);
    } catch {
      setUser(null);
    }
  }
  useEffect(() => {
    refresh();
  }, []);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  useEffect(() => {
    if (msg) {
      const t = setTimeout(() => toast(""), 4000);
      return () => clearTimeout(t);
    }
  }, [msg]);
  useEffect(() => {
    if (!user) return;
    const socket = io(host, { withCredentials: true });
    socket.on("notice", () => {
      bump((x) => x + 1);
      refresh();
      toast("New notification");
    });
    const timer = setInterval(() => {
      refresh();
      bump((x) => x + 1);
    }, 60000);
    return () => {
      socket.disconnect();
      clearInterval(timer);
    };
  }, [user?.id]);
  async function run(fn) {
    if (busy) return;
    set(true);
    try {
      await fn();
      bump((x) => x + 1);
      toast("Success");
    } catch (e) {
      toast(
        e.response?.data?.error ||
          "Could not save. Check connection and try again.",
      );
      if (e.response?.status === 401) refresh();
    } finally {
      set(false);
    }
  }
  const dash = pathname.startsWith("/app");
  return (
    <Context.Provider value={{ user, refresh, tick, run }}>
      {!dash && <Header />}
      {user === undefined ? (
        <Loading />
      ) : (
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/how" element={<How />} />
          <Route
            path="/app/:view?/:id?"
            element={
              <React.Suspense fallback={<Loading />}>
                <Dashboard />
              </React.Suspense>
            }
          />
          {[
            "about",
            "privacy",
            "terms",
            "support",
            "browse",
            "food/:id",
            "login",
            "register",
          ].map((path) => (
            <Route
              key={path}
              path={"/" + path}
              element={
                <main className="wrap section">
                  {path === "browse" ? (
                    <Browse />
                  ) : path === "food/:id" ? (
                    <Details />
                  ) : ["login", "register"].includes(path) ? (
                    <Auth key={path} signup={path === "register"} />
                  ) : (
                    <Info page={path} />
                  )}
                </main>
              }
            />
          ))}
          <Route path="*" element={<Navigate to="/" />} />
        </Routes>
      )}
      {!dash && <Footer />}
      {(msg || busy) && (
        <div className="toast" role="status">
          {busy ? "Saving…" : msg}
        </div>
      )}
    </Context.Provider>
  );
}
createRoot(document.getElementById("root")).render(
  <BrowserRouter>
    <Root />
  </BrowserRouter>,
);
