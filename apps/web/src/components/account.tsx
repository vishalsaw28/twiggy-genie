import { useState, type FormEvent } from "react";
import { city, diet, allergen, profile, token, type Profile } from "@twiggy/contracts/auth";
import { ArrowRight } from "lucide-react";
import { api } from "../api";
import { Brand, Bowl } from "./brand";
import { Button } from "./ui/button";

export function Account({
  demo,
  session,
  onReady,
  onClose,
}: {
  demo: boolean;
  session: { jwt: string; profile: Profile } | null;
  onReady: (jwt: string, p: Profile) => void;
  onClose: () => void;
}) {
  const [mode, setMode] = useState<"login" | "register" | "eval" | "profile">(
    session ? "profile" : "login",
  );
  const [error, setError] = useState(""),
    [loading, setLoading] = useState(false);
  const p = session?.profile;
  const address = mode === "register" || mode === "profile";
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError("");
    const form = new FormData(e.currentTarget);
    const field = (key: string) => String(form.get(key) ?? "");
    try {
      const credentials = { email: field("email"), password: field("password") };
      const preferences = {
        diet: field("diet"),
        allergens: form.getAll("allergens"),
        budget: Number(field("budget")),
      };
      const fields = {
        ...preferences,
        address: {
          line1: field("line1"),
          city: field("city"),
          latitude: Number(field("latitude")),
          longitude: Number(field("longitude")),
        },
      };
      if (session) {
        onReady(session.jwt, await api(profile, "profile", session.jwt, fields, "PATCH"));
        return;
      }
      const path = mode === "eval" ? "eval/token" : "auth/" + mode;
      const body =
        mode === "login"
          ? credentials
          : mode === "eval"
            ? { ...preferences, city: field("city") }
            : { ...credentials, ...fields };
      const result = await api(token, path, "", body);
      onReady(result.token, await api(profile, "profile", result.token));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Please try again.");
    } finally {
      setLoading(false);
    }
  }
  const titles = {
    login: "Welcome back",
    register: "Create an account",
    eval: "Try a demo order",
    profile: "Your preferences",
  };
  return (
    <main className="account">
      <section className="poster">
        <Brand />
        <div>
          <h1>
            Good food.
            <br />
            <em>Granted.</em>
          </h1>
          <Bowl />
        </div>
        <p>Six cities · 120 restaurants · 3,000 dishes</p>
      </section>
      <section className="formArea">
        <form onSubmit={submit}>
          <h2>{titles[mode]}</h2>
          <p>
            {mode === "login"
              ? "Sign in to pick up where you left off."
              : mode === "eval"
                ? "Create a temporary session with a city-centre delivery address."
                : "Set your delivery details and food preferences."}
          </p>
          {(mode === "login" || mode === "register") && (
            <>
              <label>
                Email
                <input
                  name="email"
                  type="email"
                  placeholder="you@example.com"
                  required
                  autoComplete="email"
                />
              </label>
              <label>
                Password
                <input
                  name="password"
                  type="password"
                  minLength={10}
                  maxLength={128}
                  placeholder="At least 10 characters"
                  required
                  autoComplete={mode === "register" ? "new-password" : "current-password"}
                />
              </label>
            </>
          )}
          {mode !== "login" && (
            <>
              <div className="row">
                <label>
                  City
                  <select name="city" defaultValue={p?.address.city}>
                    {city.options.map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Diet
                  <select name="diet" defaultValue={p?.diet ?? "veg"}>
                    {diet.options.map((c) => (
                      <option key={c} value={c}>
                        {c === "nonveg" ? "Non-veg" : c[0]?.toUpperCase() + c.slice(1)}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <label>
                Budget per order (₹)
                <input
                  required
                  type="number"
                  name="budget"
                  min={1}
                  max={1000000}
                  defaultValue={p?.budget ?? 1000}
                />
              </label>
              <fieldset>
                <legend>Allergens to exclude</legend>
                <div className="tags">
                  {allergen.options.map((a) => (
                    <label key={a}>
                      <input
                        type="checkbox"
                        defaultChecked={p?.allergens.includes(a)}
                        name="allergens"
                        value={a}
                      />
                      {a.replace("_", " ")}
                    </label>
                  ))}
                </div>
              </fieldset>
              {address && (
                <>
                  <label>
                    Delivery address
                    <input
                      name="line1"
                      required
                      defaultValue={p?.address.line1}
                      placeholder="Building and street"
                    />
                  </label>
                  <div className="row">
                    {(["latitude", "longitude"] as const).map((k) => (
                      <label key={k}>
                        {k === "latitude" ? "Latitude" : "Longitude"}
                        <input
                          name={k}
                          type="number"
                          required
                          step="any"
                          min={k === "latitude" ? -90 : -180}
                          max={k === "latitude" ? 90 : 180}
                          defaultValue={p?.address[k]}
                        />
                      </label>
                    ))}
                  </div>
                </>
              )}
            </>
          )}
          {error && <p role="alert">{error}</p>}
          <Button type="submit" disabled={loading}>
            {loading
              ? "Please wait…"
              : mode === "login"
                ? "Sign in"
                : mode === "profile"
                  ? "Save preferences"
                  : mode === "eval"
                    ? "Start demo"
                    : "Create account"}
            <ArrowRight size={18} />
          </Button>
          {mode === "login" && demo && (
            <Button
              variant="outline"
              onClick={() => {
                setMode("eval");
                setError("");
              }}
            >
              Try the demo
            </Button>
          )}
          <Button
            variant="ghost"
            onClick={() => {
              if (session) onClose();
              else {
                setError("");
                setMode(mode === "login" ? "register" : "login");
              }
            }}
          >
            {session
              ? "Back to chat"
              : mode === "login"
                ? "New here? Create an account"
                : "Back to sign in"}
          </Button>
        </form>
      </section>
    </main>
  );
}
