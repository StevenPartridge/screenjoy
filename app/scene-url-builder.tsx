'use client';
import { useState } from 'react';
import { defaultSceneValues, parseSceneParameters, sceneForGallery, sceneSourceUrl } from './scene-config';

export function SceneUrlBuilder({ gallery }: { gallery: string }) {
  const scene = sceneForGallery(gallery);
  const [values, setValues] = useState(() => defaultSceneValues(scene));
  const [notice, setNotice] = useState('');
  const { errors } = parseSceneParameters(scene, new URLSearchParams(values));
  const url = sceneSourceUrl(scene, values);
  async function copy() {
    if (errors.length) return;
    try { await navigator.clipboard.writeText(url); setNotice('URL copied. Paste it into an OBS Browser Source.'); }
    catch { setNotice('Select and copy the URL below.'); }
  }
  return <section className="source-config" aria-labelledby="source-config-title">
    <div className="source-config-intro"><p className="eyebrow">No install needed</p><h2 id="source-config-title">Give your camera a little world.</h2><p>Use {scene.title} as an OBS Browser Source, a video-call backdrop, or a window of its own.</p><p>Set the source size to your canvas (for example, 1920 × 1080). Fullscreen fills that rectangle without page controls; no browser fullscreen permission is needed.</p></div>
    <form onSubmit={event => { event.preventDefault(); void copy(); }}>
      <div className="source-fields">{scene.fields.filter(field => field.name === 'seed' || field.name === 'speed' || field.name === 'mode' || field.name === 'fullscreen' || field.name === 'keepalive').map(field => renderField(field.name))}</div>
      <details className="source-advanced"><summary>All component settings</summary><div className="source-fields">{scene.fields.filter(field => !['seed','speed','mode','fullscreen','keepalive'].includes(field.name)).map(field => renderField(field.name))}</div></details>
      {scene.gallery === 'golf' && <p className="source-note">Golf needs a player; this link does not autoplay. Use OBS’s Interact window to play. A shared hole address takes precedence over seed and course settings.</p>}
      <p className="source-note">For continuous sources, leave OBS’s “Shutdown source when not visible” and “Refresh browser source when scene becomes active” off. Keepalive still respects Pause and reduced motion; choose “allow” under Reduced motion to opt in.</p>
      <label className="source-url-label">Browser Source URL<textarea rows={3} readOnly value={url} onFocus={event => event.target.select()} /></label>
      {errors.length > 0 && <p className="source-errors" role="alert">{errors.join(' ')}</p>}
      <div className="source-actions"><button className="primary-button" disabled={errors.length > 0} type="submit">Copy source URL</button>{errors.length === 0 && <a className="secondary-button" href={url} target="_blank" rel="noreferrer">Open scene ↗</a>}</div>
      <p role="status" className="source-note">{notice}</p>
      <p className="source-note"><a href="https://github.com/StevenPartridge/screenjoy/blob/main/docs/browser-source.md">URL reference</a> · Every configuration field uses its component attribute name in the URL.</p>
    </form>
  </section>;
  function renderField(name: string) {
    const field = scene.fields.find(candidate => candidate.name === name)!;
    const id = `source-${field.name}`;
    const update = (value: string) => { setValues(current => ({ ...current, [field.name]: value })); setNotice(''); };
    return <label key={name} htmlFor={id} className={field.type === 'boolean' ? 'source-toggle' : 'source-field'}>
      {field.type === 'boolean' ? <><input id={id} type="checkbox" checked={values[name] === 'true'} onChange={event => update(String(event.target.checked))} /><span>{field.label}</span></> : <><span>{field.label}</span>{field.type === 'select' ? <select id={id} value={values[name]} onChange={event => update(event.target.value)}>{field.options!.map(option => <option key={option} value={option}>{option}</option>)}</select> : <input id={id} type={field.type} min={field.min} max={field.max} step={field.step} value={values[name]} onChange={event => update(event.target.value)} />}</>}
      {field.hint && <small>{field.hint}</small>}
    </label>;
  }
}
