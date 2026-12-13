import { useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState } from 'preact/hooks';
import { EXAMPLES, analyze, decodeShare, encodeShare, markdownReport, newStack, parseInspectionCsv, parseStack, serializeStack, StackError, type InspectionImport, type Stack } from '../core';
import { reducer } from '../state';
import { loadCurrent, loadLibrary, loadTheme, removeFromLibrary, saveCurrent, saveTheme, saveToLibrary, type Theme } from '../storage';
import { useMonteCarlo } from '../useMonteCarlo';
import { ChainTable } from './ChainTable';
import { ImportPanel } from './ImportPanel';
import { LoopDiagram } from './LoopDiagram';
import { Results } from './Results';
import { TitleBlock } from './TitleBlock';

/** Reads a share link from the address bar: a stack to open, an error to show, or nothing. */
function readHash(): { stack?: Stack; notice?: string } {
  try {
    const shared = decodeShare(location.hash);
    return shared ? { stack: shared, notice: `Opened the shared stack "${shared.name}".` } : {};
  } catch (e) {
    return { notice: `Could not open the shared link: ${(e as Error).message}` };
  }
}

function clearHash() {
  if (location.hash.includes('s=')) history.replaceState(null, '', location.pathname + location.search);
}

function initial(): { stack: Stack; notice: string | null } {
  const h = readHash();
  return { stack: h.stack ?? loadCurrent() ?? structuredClone(EXAMPLES[0].stack), notice: h.notice ?? null };
}

function download(name: string, text: string, type: string) {
  const blob = new Blob([text], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function slug(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 60) || 'stack'
  );
}

export function App() {
  const init = useMemo(initial, []);
  const [stack, dispatch] = useReducer(reducer, init.stack);
  const [notice, setNotice] = useState<string | null>(init.notice);
  const [library, setLibrary] = useState<Stack[]>(() => loadLibrary());
  const [theme, setTheme] = useState<Theme>(() => loadTheme());
  const [dragging, setDragging] = useState(false);
  const [pending, setPending] = useState<{ name: string; data: InspectionImport } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const analysis = useMemo(() => analyze(stack), [stack]);
  const mc = useMonteCarlo(stack);

  // Save right after each change, and again when the page is hidden, so a quick reload or close keeps the last edit.
  const latest = useRef(stack);
  useLayoutEffect(() => {
    latest.current = stack;
    saveCurrent(stack);
  }, [stack]);

  useEffect(() => {
    clearHash();
    const onHash = () => {
      const h = readHash();
      if (h.stack) dispatch({ type: 'replace', stack: h.stack });
      if (h.notice) setNotice(h.notice);
      clearHash();
    };
    const onHide = () => saveCurrent(latest.current);
    window.addEventListener('hashchange', onHash);
    window.addEventListener('pagehide', onHide);
    return () => {
      window.removeEventListener('hashchange', onHash);
      window.removeEventListener('pagehide', onHide);
    };
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'auto') root.removeAttribute('data-theme');
    else root.setAttribute('data-theme', theme);
    saveTheme(theme);
  }, [theme]);

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 6000);
    return () => clearTimeout(t);
  }, [notice]);

  const openText = (text: string, source: string) => {
    try {
      const s = parseStack(text);
      dispatch({ type: 'replace', stack: s });
      setNotice(`Opened "${s.name}" from ${source}.`);
    } catch (e) {
      const msg = e instanceof StackError ? e.issues.slice(0, 3).map((i) => (i.path ? `${i.path} ${i.message}` : i.message)).join('; ') : (e as Error).message;
      setNotice(`${source} is not a Gapwise stack: ${msg}`);
    }
  };

  const openFile = async (file: File) => {
    if (file.size > 2_000_000) {
      setNotice(`${file.name} is too large to be a stack file.`);
      return;
    }
    const text = await file.text();
    if (!/\.csv$/i.test(file.name)) {
      openText(text, file.name);
      return;
    }
    try {
      const data = parseInspectionCsv(text);
      if (data.rows.length === 0) setNotice(`${file.name} has no length dimensions to import.`);
      else {
        setNotice(null);
        setPending({ name: file.name, data });
      }
    } catch (e) {
      setNotice(`${file.name}: ${(e as Error).message}`);
    }
  };

  const share = async () => {
    const url = `${location.origin}${location.pathname}#${encodeShare(stack)}`;
    try {
      await navigator.clipboard.writeText(url);
      setNotice('Link copied. Anyone with it sees this stack; nothing is uploaded.');
    } catch {
      window.prompt('Copy this link:', url);
    }
  };

  const themeLabel = theme === 'auto' ? 'Theme: auto' : theme === 'paper' ? 'Theme: paper' : 'Theme: blueprint';
  const nextTheme: Record<Theme, Theme> = { auto: 'paper', paper: 'blueprint', blueprint: 'auto' };

  return (
    <div
      class={`sheet ${dragging ? 'dragging' : ''}`}
      onDragOver={(e) => {
        if (e.dataTransfer?.types.includes('Files')) {
          e.preventDefault();
          setDragging(true);
        }
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setDragging(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        const f = e.dataTransfer?.files[0];
        if (f) void openFile(f);
      }}
    >
      <a class="skip" href="#chain-title">
        Skip to the tolerance chain
      </a>
      <header class="topbar">
        <div class="brand">
          <svg class="logo" viewBox="0 0 32 32" aria-hidden="true">
            <path d="M4 8h10M4 8v16M18 24h10M28 24V8" />
            <path d="M14 16h4" class="logo-gap" />
            <path d="M12 13l2 3-2 3M20 13l-2 3 2 3" class="logo-gap" />
          </svg>
          <div>
            <h1>Gapwise</h1>
            <p class="tag">Check that parts fit before you make them.</p>
          </div>
        </div>
        <nav class="tools" aria-label="File and sharing">
          <button type="button" class="btn" onClick={() => dispatch({ type: 'replace', stack: newStack() })}>
            New
          </button>
          <label class="btn select-btn">
            <span>Examples</span>
            <select
              aria-label="Open an example"
              value=""
              onChange={(e) => {
                const sel = e.target as HTMLSelectElement;
                const ex = EXAMPLES.find((x) => x.id === sel.value);
                sel.value = '';
                if (ex) {
                  dispatch({ type: 'replace', stack: structuredClone(ex.stack) });
                  setNotice(`Opened the example "${ex.title}".`);
                }
              }}
            >
              <option value="" disabled>
                Examples
              </option>
              {EXAMPLES.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.title}
                </option>
              ))}
            </select>
          </label>
          <button type="button" class="btn" onClick={() => fileRef.current?.click()}>
            Open…
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".json,application/json,.csv,text/csv"
            class="sr-only"
            tabIndex={-1}
            aria-label="Open a stack file or an Onshape inspection table CSV"
            onChange={(e) => {
              const input = e.target as HTMLInputElement;
              const f = input.files?.[0];
              if (f) void openFile(f);
              input.value = '';
            }}
          />
          <button type="button" class="btn" onClick={() => download(`${slug(stack.name)}.stack.json`, serializeStack(stack), 'application/json')}>
            Save file
          </button>
          <button type="button" class="btn" onClick={() => download(`${slug(stack.name)}-report.md`, markdownReport(stack), 'text/markdown')}>
            Report
          </button>
          <button type="button" class="btn" onClick={() => window.print()}>
            Print
          </button>
          <button type="button" class="btn primary" onClick={() => void share()}>
            Copy link
          </button>
          <button type="button" class="btn ghost" onClick={() => setTheme(nextTheme[theme])} aria-label={`${themeLabel}. Change theme`}>
            {theme === 'blueprint' ? '◐' : theme === 'paper' ? '○' : '◑'}
          </button>
        </nav>
      </header>

      <div class="notice" role="status" aria-live="polite">
        {notice && (
          <p>
            {notice}{' '}
            <button type="button" class="link" onClick={() => setNotice(null)} aria-label="Dismiss message">
              ×
            </button>
          </p>
        )}
      </div>

      <main class="layout">
        <div class="col main-col">
          <TitleBlock stack={stack} dispatch={dispatch} />
          {pending && (
            <ImportPanel
              key={pending.name}
              name={pending.name}
              data={pending.data}
              units={stack.units}
              dispatch={dispatch}
              onDone={(message) => {
                setPending(null);
                setNotice(message);
              }}
            />
          )}
          <ChainTable stack={stack} analysis={analysis} dispatch={dispatch} onNotice={setNotice} />
          {stack.dimensions.length > 0 && (
            <section class="panel" aria-labelledby="loop-title">
              <header class="panel-head">
                <h2 id="loop-title">
                  <span class="zone">C</span> Loop diagram
                </h2>
              </header>
              <LoopDiagram stack={stack} gap={analysis.nominalGap} />
            </section>
          )}
        </div>
        <div class="col side-col">
          <Results stack={stack} analysis={analysis} mc={mc.result} running={mc.running} />
          <section class="panel library" aria-labelledby="lib-title">
            <header class="panel-head">
              <h2 id="lib-title">
                <span class="zone">D</span> My stacks
              </h2>
              <button
                type="button"
                class="btn small"
                onClick={() => {
                  setLibrary(saveToLibrary(stack));
                  setNotice(`Saved "${stack.name}" in this browser.`);
                }}
              >
                Save here
              </button>
            </header>
            {library.length === 0 ? (
              <p class="empty">Stacks you save stay in this browser. Use Save file to keep them in git.</p>
            ) : (
              <ul class="lib-list">
                {library.map((s) => (
                  <li key={s.name}>
                    <button type="button" class="link" onClick={() => dispatch({ type: 'replace', stack: structuredClone(s) })}>
                      {s.name}
                    </button>
                    <span class="lib-meta">
                      {s.dimensions.length} {s.dimensions.length === 1 ? 'dimension' : 'dimensions'}, {s.units}
                    </span>
                    <button type="button" class="icon danger" aria-label={`Remove ${s.name} from my stacks`} onClick={() => setLibrary(removeFromLibrary(s.name))}>
                      ×
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </main>
      <footer class="foot">
        <p>
          Gapwise runs in your browser; nothing leaves your device. Free and open source under the MIT license.{' '}
          <a href="https://github.com/Dioxyde-de-carbons/gapwise">Source on GitHub</a>
        </p>
      </footer>
      {dragging && (
        <div class="drop" aria-hidden="true">
          Drop a .stack.json file or an Onshape inspection table CSV
        </div>
      )}
    </div>
  );
}
