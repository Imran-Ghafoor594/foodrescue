import test from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
process.env.NODE_ENV = "test";
const { app } = await import("../src/index.js");
const { db, env } = await import("../src/core.js");
assert.ok(
  ["localhost", "127.0.0.1"].includes(new URL(env.DATABASE_URL).hostname),
);
const login = async (name) => {
  const a = request.agent(app);
  await a
    .post("/api/auth/login")
    .send({ email: name + "@demo.test", password: "RescueDemo!26" })
    .expect(200);
  return a;
};
const stamp = Date.now();
test("account, document and approval", async () => {
  const a = request.agent(app);
  await a.get("/api/auth/me").expect(401);
  await a
    .post("/api/auth/register")
    .send({
      name: "Test",
      phone: "03000000000",
      role: "DONOR",
      email: stamp + "@test.test",
      password: "TestPassword12",
    })
    .expect(201);
  await a.post("/api/donations").send({}).expect(403);
  await a
    .post("/api/files/document")
    .attach("file", Buffer.from("invalid"), "file.pdf")
    .expect(400);
  const f = await a
    .post("/api/files/document")
    .attach("file", Buffer.from("%PDF-test"), "file.pdf")
    .expect(201);
  const org = await a
    .post("/api/organizations")
    .send({
      name: "test",
      address: "Lahore",
      license: "test",
      lat: 31,
      lng: 74,
      document: f.body.id,
    })
    .expect(201);
  await a.get("/api/admin/users").expect(403);
  const admin = await login("admin");
  await admin
    .patch("/api/admin/organizations/" + org.body.id)
    .send({ status: "APPROVED" })
    .expect(200);
  assert.equal((await a.get("/api/auth/me")).body.org.status, "APPROVED");
  await a.post("/api/auth/logout").expect(204);
  await a.get("/api/auth/me").expect(401);
});
test("concurrent reservations, chain of custody and distribution", async () => {
  const [d, n, b, v, v2] = await Promise.all(
    ["donor", "ngo", "ngo2", "volunteer", "volunteer2"].map(login),
  );
  const data = {
    title: "Test rice " + stamp,
    categoryId: (await d.get("/api/categories")).body[0].id,
    unit: "KG",
    quantity: 50,
    description: "rice",
    address: "Lahore",
    lat: 31,
    lng: 74,
    prepared: stamp - 1000,
    deadline: stamp + 3600000,
    expiry: stamp + 7200000,
    storage: "Cold",
    allergens: "Unknown",
    declared: true,
  };
  await d
    .post("/api/donations")
    .send({ ...data, deadline: stamp - 100 })
    .expect(400);
  const create = async () =>
    "/api/donations/" +
    (await d.post("/api/donations").send(data).expect(201)).body.id;
  const url = await create();
  await d
    .post(url + "/claims")
    .send({ quantity: 1 })
    .expect(403);
  await n
    .post(url + "/claims")
    .send({ quantity: -1 })
    .expect(400);
  const reserve = (a, q) => a.post(url + "/claims").send({ quantity: q });
  const res = await Promise.all([reserve(n, 30), reserve(b, 30)]);
  assert.deepEqual(res.map((x) => x.status).sort(), [201, 409]);
  const [owner, other] = res[0].status === 201 ? [n, b] : [b, n];
  const claim = "/api/claims/" + res.find((x) => x.status === 201).body.id;
  await reserve(other, 20).expect(201);
  assert.equal((await d.get(url)).body.remaining, 0);
  const act = (a, x, code = 200, data = {}) =>
    a
      .post(claim + "/" + x)
      .send(data)
      .expect(code);
  await act(other, "request", 403);
  await act(owner, "request");
  await act(v, "accept");
  await act(v2, "collect", 403);
  await act(v, "deliver", 409);
  await act(v, "collect");
  await act(d, "handover");
  await act(v, "deliver");
  await act(owner, "distribute", 409, { quantity: 1, beneficiaries: 1 });
  await act(owner, "receive");
  assert.equal((await owner.get(claim)).body.distributions.length, 0);
  await act(owner, "distribute", 200, { quantity: 9, beneficiaries: 3 });
  await act(owner, "distribute", 409, { quantity: 22, beneficiaries: 4 });
  await act(owner, "distribute", 200, { quantity: 21, beneficiaries: 4 });
  assert.equal((await owner.get(claim)).body.status, "DISTRIBUTED");
  assert.ok(
    (await d.get("/api/notifications")).body.some((x) =>
      x.message.includes(data.title),
    ),
  );
  const expired = await create();
  await db.donation.update({
    where: { id: Number(expired.split("/").pop()) },
    data: { deadline: new Date(stamp - 10) },
  });
  await n
    .post(expired + "/claims")
    .send({ quantity: 2 })
    .expect(409);
  assert.equal((await d.get(expired)).body.status, "EXPIRED");
});
test("suspension, ownership, cancellation and task decline", async () => {
  const [a, v, d, d2, n] = await Promise.all(
    ["admin", "volunteer3", "donor", "donor2", "ngo3"].map(login),
  );
  const id = (await v.get("/api/auth/me")).body.id;
  await a
    .patch("/api/admin/users/" + id)
    .send({ active: false })
    .expect(200);
  await v.get("/api/claims").expect(401);
  await a
    .patch("/api/admin/users/" + id)
    .send({ active: true })
    .expect(200);
  const volunteer = await login("volunteer3");
  const data = {
    title: "Reserve " + stamp,
    categoryId: (await d.get("/api/categories")).body[0].id,
    quantity: 3,
    unit: "PACK",
    prepared: stamp - 1000,
    deadline: stamp + 100000,
    expiry: stamp + 200000,
    description: "Fresh",
    storage: "Cold",
    allergens: "Wheat",
    declared: true,
    address: "Lahore",
    lat: 31,
    lng: 74,
  };
  const url =
    "/api/donations/" +
    (await d.post("/api/donations").send(data).expect(201)).body.id;
  await d2.patch(url).send(data).expect(404);
  await d
    .patch(url)
    .send({ ...data, quantity: 4 })
    .expect(200);
  const claim =
    "/api/claims/" +
    (
      await n
        .post(url + "/claims")
        .send({ quantity: 3 })
        .expect(201)
    ).body.id;
  await d.delete(url).expect(404);
  await n.post(claim + "/request").expect(200);
  await volunteer.post(claim + "/decline").expect(200);
  await volunteer.post(claim + "/accept").expect(403);
  await n.post(claim + "/cancel").expect(200);
  assert.equal((await d.get(url)).body.remaining, 4);
  await d.delete(url).expect(200);
  await n
    .post(url + "/claims")
    .send({ quantity: 1 })
    .expect(409);
});
