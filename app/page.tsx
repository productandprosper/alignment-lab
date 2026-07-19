"use client";

import { useState } from "react";
import {
  buildBlueprint,
  blueprintToMarkdown,
  blueprintFilename,
  type Blueprint,
} from "@/lib/blueprint/generate";

/**
 * The Alignment Engine — no login. Enter a name and birth date, generate a
 * blueprint, read it, and download it as Markdown. Everything runs in the
 * browser: no account, no database, no data leaves the page.
 */
export default function Home() {
  const [name, setName] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [blueprint, setBlueprint] = useState<Blueprint | null>(null);
  const [error, setError] = useState<string | null>(null);

  function onGenerate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!name.trim() || !birthDate) {
      setError("Add a name and a birth date first.");
      return;
    }
    try {
      setBlueprint(buildBlueprint({ fullName: name, birthDate }));
    } catch {
      setError("That birth date didn’t read cleanly — try again.");
    }
  }

  function onDownload() {
    if (!blueprint) return;
    const md = blueprintToMarkdown(blueprint);
    const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = blueprintFilename(blueprint.name);
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function onReset() {
    setBlueprint(null);
    setError(null);
  }

  return (
    <main className="wrap">
      <h1 className="title">The Alignment Engine</h1>
      <p className="tagline">A mirror, not a verdict.</p>

      {!blueprint ? (
        <form className="card form" onSubmit={onGenerate}>
          <label className="field">
            <span className="field__label">Your full name</span>
            <input
              className="field__input"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Jane Doe"
              autoComplete="off"
            />
          </label>
          <label className="field">
            <span className="field__label">Your birth date</span>
            <input
              className="field__input"
              type="date"
              value={birthDate}
              onChange={(e) => setBirthDate(e.target.value)}
            />
          </label>
          {error && <p className="error">{error}</p>}
          <button className="btn btn--primary" type="submit">
            Generate my blueprint
          </button>
        </form>
      ) : (
        <div className="card result">
          <div className="result__head">
            <h2 className="result__name">{blueprint.name}</h2>
            <div className="result__actions">
              <button className="btn btn--primary" onClick={onDownload}>
                Download .md
              </button>
              <button className="btn btn--ghost" onClick={onReset}>
                Start over
              </button>
            </div>
          </div>

          {blueprint.sections.map((s) => (
            <section className="section" key={s.facet}>
              <div className="section__head">
                <span className="section__label">{s.label}</span>
                <span className="section__number">{s.number}</span>
              </div>
              <p className="section__essence">{s.essence}</p>
              <p className="section__text">{s.text}</p>
            </section>
          ))}

          <p className="fineprint">
            Read each as “this rings true” or “this doesn’t” — never as a fixed
            fact about you.
          </p>
        </div>
      )}
    </main>
  );
}
