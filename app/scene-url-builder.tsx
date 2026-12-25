"use client";
import { createContext, useContext, useState } from "react";
import {
  defaultSceneValues,
  flightLabel,
  parseSceneParameters,
  sceneForGallery,
  sceneSourceUrl,
  versionLabel,
  type SceneField,
} from "./scene-config";

const primaryFields = new Set(["release", "seed", "speed", "mode", "fullscreen", "keepalive"]);

// Only the static site serves /scene routes. The Vinext demo uses the public host.
export const BrowserSourceOrigin = createContext<string | undefined>(undefined);

export function SceneUrlBuilder({
  gallery,
  settings,
}: {
  gallery: string;
  settings: Record<string, string>;
}) {
  const [overrides, setOverrides] = useState<Record<string, string>>({});
  const scene = sceneForGallery(gallery, overrides.release ?? settings.release);
  const primary = (field: SceneField) => primaryFields.has(field.name) || (scene.versions && field.name === "version");
  const initial = scene.release===settings.release ? settings : {seed:settings.seed};
  const values:Record<string,string> = { ...defaultSceneValues(scene), ...initial, ...overrides };
  const [notice, setNotice] = useState("");
  const { errors } = parseSceneParameters(scene, new URLSearchParams(values));
  const url = sceneSourceUrl(scene, values, useContext(BrowserSourceOrigin));
  async function copy() {
    if (errors.length) return;
    try {
      await navigator.clipboard.writeText(url);
      setNotice("URL copied. Paste it into an OBS Browser Source.");
    } catch {
      setNotice("Select and copy the URL below.");
    }
  }
  return (
    <section className="source-config" aria-labelledby="source-config-title">
      <p>Paste this URL into an OBS Browser Source and match its size to your canvas.</p>
      {gallery === "poker" && <p className="source-note">Open Interact in OBS to play. Each version and seed has a separate table in this browser.</p>}
      {gallery === "quest" && (
        <p className="source-note">At each gate, open Interact in OBS to answer. The game waits for you.</p>
      )}
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void copy();
        }}
      >
        <div className="source-fields">
          {scene.fields.filter(primary).map(renderField)}
        </div>
        <details className="source-advanced">
          <summary>More settings</summary>
          <div className="source-fields">
            {scene.fields.filter((field) => !primary(field)).map(renderField)}
          </div>
          <p className="source-note">
            For continuous sources, leave OBS’s “Shutdown source when not visible” and “Refresh browser
            source when scene becomes active” off. {scene.release!=="0.1.0" && "Keepalive respects Pause and reduced motion."} Choose
            “allow” under Reduced motion to opt in.
          </p>
        </details>
        {scene.gallery === "golf" && (
          <p className="source-note">
            Golf needs a player. Use OBS’s Interact window to play. A shared hole address takes precedence
            over seed and course settings.
          </p>
        )}
        <label className="source-url-label">
          Browser Source URL
          <textarea rows={3} readOnly value={url} onFocus={(event) => event.target.select()} />
        </label>
        {errors.length > 0 && (
          <p className="source-errors" role="alert">
            {errors.join(" ")}
          </p>
        )}
        <div className="source-actions">
          <button className="primary-button" disabled={errors.length > 0} type="submit">
            Copy source URL
          </button>
          {errors.length === 0 && (
            <a className="secondary-button" href={url} target="_blank" rel="noreferrer">
              Open scene ↗
            </a>
          )}
        </div>
        <p role="status" className="source-note">
          {notice}
        </p>
        <p className="source-note">
          <a href="https://github.com/StevenPartridge/screenjoy/blob/main/docs/browser-source.md">
            URL reference
          </a>{" "}
          ↗
        </p>
      </form>
    </section>
  );
  function renderField(field: SceneField) {
    const { name } = field;
    const id = `source-${field.name}`;
    const update = (value: string) => {
      setOverrides((current) => field.name==="release" ? {release:value} : ({ ...current, [field.name]: value }));
      setNotice("");
    };
    return (
      <label
        key={name}
        htmlFor={id}
        className={field.type === "boolean" ? "source-toggle" : "source-field"}
      >
        {field.type === "boolean" ? (
          <>
            <input
              id={id}
              type="checkbox"
              checked={values[name] === "true"}
              onChange={(event) => update(String(event.target.checked))}
            />
            <span>{field.label}</span>
          </>
        ) : (
          <>
            <span>{field.label}</span>
            {field.type === "select" ? (
              <select id={id} value={values[name]} onChange={(event) => update(event.target.value)}>
                {field.options!.map((option) => (
                  <option key={option} value={option}>
                    {name === "version" && scene.versions ? versionLabel(scene.versions.find(item => item.version === option)!) : gallery === "starliner" && name === "mode" ? flightLabel(option) : option}
                  </option>
                ))}
              </select>
            ) : (
              <input
                id={id}
                type={field.type}
                maxLength={field.maxLength}
                min={field.min}
                max={field.max}
                step={field.step}
                value={values[name]}
                onChange={(event) => update(event.target.value)}
              />
            )}
          </>
        )}
        {field.hint && <small>{field.hint}</small>}
      </label>
    );
  }
}
