import { useState } from 'react';
import { me } from '../engine/core';
import { schoolOf, schoolProblem, setSchool, type School } from '../engine/school';
import { act, useLeague } from '../store';
import { Page } from '../ui/kit';
import { SchoolEditor, SchoolPreview } from '../ui/SchoolEditor';

export function SchoolScreen() {
  const L = useLeague(); const [patch, setPatch] = useState<Partial<School>>({}); const now = schoolOf(me(L)); const s = { ...now, ...patch };
  const dirty = (Object.keys(patch) as (keyof School)[]).some((k) => patch[k] !== now[k]); const bad = schoolProblem(L, s);
  const save = <div className="row"><button className="btn go" disabled={!dirty || !!bad} onClick={() => { act((l) => setSchool(l, s)); setPatch({}); }}>Save changes</button><button className="btn" disabled={!dirty} onClick={() => setPatch({})}>Undo</button>{bad ? <span className="bad" role="alert">{bad}</span> : dirty && <span className="dim">Not saved yet.</span>}</div>;
  return <Page title="Your school" sub="Change the name, colors, logo, uniforms and field. Your record and players stay the same.">
    <div className="schoolrow"><div className="schoolside"><SchoolPreview s={s} />{save}</div><div className="panel"><SchoolEditor s={s} abbr={patch.abbr} set={(p) => setPatch({ ...patch, ...p })} /></div></div></Page>;
}
