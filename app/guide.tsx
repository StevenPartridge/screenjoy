import { useEffect, useRef, useState, type RefObject } from "react";
import type { SaverName, Settings } from "./gallery";
import { sceneForGallery } from "./scene-config";
import { SceneUrlBuilder } from "./scene-url-builder";
import { Icon } from "./icons";
import { clearSavedData, returnToGallery } from "./saved-data";
import { withReviewLock } from "./golf/lab/feedback";

const repo = "https://github.com/StevenPartridge/screenjoy";

function CopyButton({ text, label }: { text: string; label: string }) {
  const [result, setResult] = useState("");
  useEffect(() => {
    if (!result) return;
    const timer = setTimeout(() => setResult(""), 2400);
    return () => clearTimeout(timer);
  }, [result]);
  return (
    <button
      type="button"
      className="primary-button"
      aria-label={label}
      disabled={!text}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setResult("Copied!");
        } catch {
          setResult("Select and copy manually");
        }
      }}
    >
      <Icon name={result === "Copied!" ? "check" : "copy"} />
      <span aria-live="polite">{result || label}</span>
    </button>
  );
}

export function Share({
  dialog,
  name,
  text,
}: {
  dialog: RefObject<HTMLDialogElement | null>;
  name: SaverName;
  text: string;
}) {
  const close = () => dialog.current?.close();
  return (
    <dialog
      ref={dialog}
      className="panel share"
      aria-labelledby="share-title"
      onClick={(event) => {
        if (event.target === dialog.current) close();
      }}
    >
      <div className="panel-body">
        <button type="button" className="icon-button close" aria-label="Close share" onClick={close}>
          <Icon name="close" />
        </button>
        <h2 id="share-title">Share {sceneForGallery(name).title}</h2>
        <p>
          {name === "golf"
            ? "Anyone with this link can play this hole from the tee."
            : name === "quest"
              ? "Share this route and walking speed. Each player keeps their own progress."
              : "Open this scene from the start with the same seed and settings."}
        </p>
        <input aria-label="Scene link" readOnly value={text} onFocus={(event) => event.target.select()} />
        <CopyButton
          key={text}
          text={text}
          label={name === "golf" ? "Copy hole link" : name === "starliner" ? "Copy seat link" : "Copy link"}
        />
      </div>
    </dialog>
  );
}

function About() {
  const [error, setError] = useState("");
  async function clear() {
    if (!window.confirm(
      "Erase all Atlas Quest progress and ratings, Ski records, Golf progress, scores and lab notes on this site in this browser? Open games will reset. This cannot be undone.",
    )) return;
    try {
      await withReviewLock(() => {
        clearSavedData(window.localStorage);
        returnToGallery();
      });
    } catch {
      setError("Could not clear all saved data. Check your browser’s site storage settings.");
    }
  }
  return (
    <>
      <h2 id="about-title">About Screenjoy</h2>
      <p>
        Ten little worlds by Steven Partridge. Unlock the gates of Atlas Quest, feed a school of fish
        or squeeze in a round of golf.
      </p>
      <dl className="shortcuts">
        <div>
          <dt>Switch scenes</dt>
          <dd>
            <kbd>←</kbd> <kbd>→</kbd> or <kbd>1</kbd> – <kbd>9</kbd> and <kbd>0</kbd>
          </dd>
        </div>
        <div>
          <dt>Pause or resume</dt>
          <dd>
            <kbd>Space</kbd>
          </dd>
        </div>
        <div>
          <dt>Full screen</dt>
          <dd>
            <kbd>F</kbd>
          </dd>
        </div>
      </dl>
      <p>
        Choose <strong>Use scene</strong> to put a scene on your site or in OBS. Each is a web component
        that resizes with its container and respects reduced motion.
      </p>
      <div className="links">
        <a href={repo}>GitHub ↗</a>
        <a href="https://www.npmjs.com/org/screenjoy">npm ↗</a>
        <a href="/licenses.txt">Licenses ↗</a>
      </div>
      <p>
        This browser saves Quest progress and ratings, Ski records, Golf rounds, totals and lab notes.
        Review seeds, timestamps and notes before sharing exported files. Clearing data returns you to the gallery.
      </p>
      <button className="secondary-button" type="button" onClick={clear}>Clear saved data</button>
      {error && <p role="alert">{error}</p>}
    </>
  );
}

function Installation({ name, values }: { name: SaverName; values: Settings }) {
  const { slug, tag, title } = sceneForGallery(name);
  const pkg = "@screenjoy/" + slug;
  const attributes = Object.entries(values)
    .map(
      ([key, value]) =>
        `  ${key}="${value.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;")}"`,
    );
  const size = name === "golf" ? "aspect-ratio: 1;" : name === "quest" ? "height: 480px;" : "height: 360px;";
  const snippet = [
    `npm install ${pkg}@0.2.1`,
    "",
    `import "${pkg}";`,
    "",
    `<${tag}`,
    ...attributes,
    `  style="width: 100%; ${size}"`,
    `></${tag}>`,
  ].join("\n");
  return (
    <>
      <p>
        Install the matching package, import it with a bundler like Vite, then add the element to your HTML.
      </p>
      <pre tabIndex={0} aria-label={title + " installation example"}>
        <code>{snippet}</code>
      </pre>
      <div className="actions">
        <CopyButton text={snippet} label="Copy example" />
        <div className="links">
          <a href={"https://www.npmjs.com/package/" + pkg}>npm ↗</a>
          <a href={repo + "/blob/main/docs/integration.md"}>Guide ↗</a>
        </div>
      </div>
    </>
  );
}

type Section = "about" | "use-it" | "source-config-title";

export function Guide({ name, values }: { name: SaverName; values: Settings }) {
  const panel = useRef<HTMLDialogElement>(null);
  const [section, setSection] = useState<Section>("use-it");
  function open(next: Section) {
    setSection(next);
    panel.current?.showModal();
    panel.current?.scrollTo(0, 0);
  }
  useEffect(() => {
    const sync = () => {
      const hash = window.location.hash.slice(1);
      if (hash === "use-it" || hash === "source-config-title" || hash === "about") open(hash);
      else panel.current?.close();
    };
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);
  return (
    <header className="masthead">
      <a className="brand" href="#demo">
        <span className="sun" aria-hidden="true" />
        Screenjoy
      </a>
      <div className="project-links">
        <button
          className="about"
          type="button"
          aria-haspopup="dialog"
          aria-label="About Screenjoy"
          onClick={() => open("about")}
        >
          <Icon name="info" />
          <span>About</span>
        </button>
        <a className="github" href={repo} aria-label="GitHub">
          <span>GitHub</span>
          <Icon name="external" />
        </a>
        <button type="button" className="use" aria-haspopup="dialog" onClick={() => open("use-it")}>
          <Icon name="code" />
          Use scene
        </button>
      </div>
      <dialog
        className="panel guide"
        ref={panel}
        aria-labelledby={section === "about" ? "about-title" : "use-it"}
        onClick={(event) => {
          if (event.target === panel.current) panel.current.close();
        }}
        onClose={() => {
          if (["#about", "#use-it", "#source-config-title"].includes(location.hash)) {
            window.history.replaceState(window.history.state, "", location.pathname + location.search);
          }
        }}
      >
        <div className="panel-body">
          <button
            type="button"
            className="icon-button close"
            aria-label="Close guide"
            onClick={() => panel.current?.close()}
          >
            <Icon name="close" />
          </button>
          {section === "about" ? (
            <About />
          ) : (
            <>
              <h2 id="use-it">Use {sceneForGallery(name).title}</h2>
              <div className="options">
                <button
                  type="button"
                  aria-pressed={section === "use-it"}
                  onClick={() => setSection("use-it")}
                >
                  Website
                </button>
                <button
                  type="button"
                  id="source-config-title"
                  aria-pressed={section === "source-config-title"}
                  onClick={() => setSection("source-config-title")}
                >
                  OBS browser source
                </button>
              </div>
              <div hidden={section !== "use-it"}>
                <Installation name={name} values={values} />
              </div>
              <div hidden={section !== "source-config-title"}>
                <SceneUrlBuilder key={name} gallery={name} settings={values} />
              </div>
            </>
          )}
        </div>
      </dialog>
    </header>
  );
}
