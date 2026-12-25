import { EVENT_SOURCE_CONTRACT } from '../remote/event-source-contract.js';
import { START_STOP_CONTRACT } from '../remote/start-stop-contract.js';
import { attachContracts } from '../remote/operable-base.js';

const STEP_OFFSET = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

export function parseMusicXmlTimeline(xmlString) {
  if (typeof xmlString !== 'string' || !xmlString.includes('<score-partwise')) {
    return [];
  }
  const divMatch = xmlString.match(/<divisions>(\d+)<\/divisions>/);
  const divisions = divMatch ? Math.max(1, Number(divMatch[1])) : 1;
  const tempoMatch = xmlString.match(/tempo="(\d+(?:\.\d+)?)"/);
  const bpm = tempoMatch ? Math.max(20, Number(tempoMatch[1])) : 120;
  const secPerDiv = 60 / bpm / divisions;

  const events = [];
  let cursorSec = 0;
  const noteRe = /<note>([\s\S]*?)<\/note>/g;
  let m;
  while ((m = noteRe.exec(xmlString)) !== null) {
    const block = m[1];
    const durMatch = block.match(/<duration>(\d+)<\/duration>/);
    const durationDiv = durMatch ? Number(durMatch[1]) : 1;
    const durationSec = durationDiv * secPerDiv;
    const lyricMatch = block.match(/<lyric>[\s\S]*?<text>([^<]+)<\/text>/);
    const isRest = /<rest\s*\/>/.test(block);
    const stepMatch = block.match(/<step>([A-G])<\/step>/);
    const octMatch = block.match(/<octave>(\d+)<\/octave>/);
    const altMatch = block.match(/<alter>(-?\d+)<\/alter>/);
    if (stepMatch && octMatch) {
      const midi = (Number(octMatch[1]) + 1) * 12 + STEP_OFFSET[stepMatch[1]] + (altMatch ? Number(altMatch[1]) : 0);
      events.push({ timeSec: cursorSec, durationSec, midi, poseName: lyricMatch ? lyricMatch[1].trim() : null, isRest: false });
    }
    if (isRest) events.push({ timeSec: cursorSec, durationSec, midi: null, poseName: null, isRest: true });
    cursorSec += durationSec;
  }
  return events;
}

export class MusicXmlDriver {
  constructor(eventBus = null) {
    this._eventBus = eventBus;
    this._timeline = [];
    this._position = 0;
    this._cursorIndex = 0;
    this._playing = false;
    this._tickListeners = new Set();
    this._loop = false;
    this._onEnded = null;

    attachContracts(this, {
      stableId: 'engine.MusicXmlDriver',
      className: 'MusicXmlDriver',
      systemId: 'engine',
      contracts: [EVENT_SOURCE_CONTRACT, START_STOP_CONTRACT],
      operations: {
        play: { params: [], handler: () => this.play() },
        pause: { params: [], handler: () => this.pause() },
        stop: { params: [], handler: () => this.stop() },
      },
      snapshot: () => ({
        playing: this._playing,
        position: this._position,
        noteCount: this._timeline.length,
      }),
      onDispose: () => this._tickListeners.clear(),
    });
  }

  onTick(listener) {
    if (typeof listener !== 'function') return () => {};
    this._tickListeners.add(listener);
    return () => this._tickListeners.delete(listener);
  }

  loadMusicXml(xmlString, options = {}) {
    this._timeline = parseMusicXmlTimeline(xmlString);
    this._loop = options.loop ?? parseMusicXmlMeta(xmlString)?.repeat ?? false;
    this._onEnded = options.onEnded || null;
    this._position = 0;
    this._cursorIndex = 0;
    return this._timeline.length;
  }

  getTimeline() {
    return this._timeline.slice();
  }

  start() { this.play(); }

  play() {
    if (this._playing) return;
    this._playing = true;
    const event = { type: 'engine.score-started', sourceId: 'engine.MusicXmlDriver' };
    this._emitDirectEvent(event);
    this._eventBus?.publish(event);
  }

  pause() { this._playing = false; }

  stop() {
    if (!this._playing && this._position === 0) return;
    this._playing = false;
    this._position = 0;
    this._cursorIndex = 0;
    const event = { type: 'engine.score-stopped', sourceId: 'engine.MusicXmlDriver' };
    this._emitDirectEvent(event);
    this._eventBus?.publish(event);
  }

  update(deltaTime) {
    if (!this._playing) return;
    this._position += Number(deltaTime || 0);
    while (this._cursorIndex < this._timeline.length && this._timeline[this._cursorIndex].timeSec <= this._position) {
      const note = this._timeline[this._cursorIndex];
      for (const l of this._tickListeners) l(note);
      this._cursorIndex += 1;
    }
    const total = this._timeline.length ? this._timeline[this._timeline.length - 1].timeSec + this._timeline[this._timeline.length - 1].durationSec : 0;
    if (total > 0 && this._position >= total) {
      if (this._loop) { this._position -= total; this._cursorIndex = 0; }
      else if (this._playing) { this._playing = false; this._onEnded?.(); }
    }
  }
}

export function parseMusicXmlMeta(xmlString) {
  if (typeof xmlString !== 'string') return null;
  const beats = Number(xmlString.match(/<beats>(\d+)<\/beats>/)?.[1] || 4);
  const beatType = Number(xmlString.match(/<beat-type>(\d+)<\/beat-type>/)?.[1] || 4);
  const bpm = Number(xmlString.match(/tempo="(\d+(?:\.\d+)?)"/)?.[1] || 120);
  const measures = (xmlString.match(/<measure[\s>]/g) || []).length;
  const repeat = /<repeat direction="backward"\/>/.test(xmlString);
  return { beats, beatType, bpm, measures, repeat };
}
