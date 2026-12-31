import {
  authorized,
  body,
  cookie,
  endpoint,
  fail,
  json,
  ready,
  sameOrigin,
  verify,
} from "../server/session.js";
export default endpoint(async (req, res) => {
  if (req.method === "GET")
    return json(res, 200, {
      admin: authorized(req),
      configured: ready(),
      local: !process.env.VERCEL,
    });
  sameOrigin(req);
  if (req.method === "DELETE") {
    res.setHeader("Set-Cookie", cookie(false));
    return json(res, 200, { ok: true });
  }
  if (req.method !== "POST") fail(405, "Use POST to sign in.");
  const { email, password } = await body(req);
  if (!(await verify(email, password)))
    fail(401, "Email or password is incorrect.");
  res.setHeader("Set-Cookie", cookie(true));
  json(res, 200, { ok: true });
});
