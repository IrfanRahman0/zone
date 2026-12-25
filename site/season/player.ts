// The clock that plays a season. It knows nothing about React or the page.
export type Snapshot = { round: number; playing: boolean; over: boolean };
type Listener = () => void;
export type Moment = {
  progress: number; // how far the teams have moved into this round, 0 to 1, starting and stopping gently
  time: number;     // rounds played so far, running evenly
};

const moving = 0.88; // the part of a round spent moving; the rest is a short pause
const longestStep = 100; // ms. A slow moment never makes the teams jump
const smooth = (part: number) => part ** 3 * (part * (part * 6 - 15) + 10);

export class SeasonPlayer {
  speed = 1000; // ms for each round
  readonly rounds: number;
  #still: () => boolean;
  #snapshot: Snapshot = { round: 0, playing: false, over: false };
  #passed = 1; // how much of this round's time is gone, 0 to 1
  #lastFrame = 0;
  #frame = 0;
  #changed = new Set<Listener>();
  #moved = new Set<Listener>();

  // still() says whether the visitor has turned animations off.
  constructor(rounds: number, still: () => boolean = () => false) {
    this.rounds = rounds;
    this.#still = still;
  }

  // React redraws when the round or the buttons change...
  snapshot = (): Snapshot => this.#snapshot;
  onChange = (listener: Listener) => this.#listen(this.#changed, listener);
  // ...while moving parts are updated directly, on every frame.
  onMove = (listener: Listener) => this.#listen(this.#moved, listener);

  moment(): Moment {
    const { round } = this.#snapshot;
    return { progress: this.#still() ? 1 : smooth(Math.min(1, this.#passed / moving)), time: round && round - 1 + this.#passed };
  }

  play(): void {
    const { playing, over } = this.#snapshot;
    if (playing) return;
    if (over) this.#set({ round: 0, over: false });
    this.#set({ playing: true });
    if (this.#passed < 1) return; // paused a moment ago, and still finishing that round
    this.#nextRound();
    this.#lastFrame = performance.now();
    this.#frame = requestAnimationFrame(this.#step);
  }

  // The round on screen finishes first, so nothing snaps into place.
  pause(): void {
    this.#set({ playing: false });
  }

  skip(): void {
    this.stop();
    this.#set({ round: this.rounds, over: true });
  }

  // Stops at once, with every team in its place.
  stop(): void {
    cancelAnimationFrame(this.#frame);
    this.#passed = 1;
    this.#set({ playing: false, over: this.#snapshot.round === this.rounds }); // stopping in the last round ends the season
    this.#tell(this.#moved);
  }

  #step = (now: number): void => {
    this.#passed = Math.min(1, this.#passed + Math.min(longestStep, Math.max(0, now - this.#lastFrame)) / this.speed);
    this.#lastFrame = now;
    this.#tell(this.#moved);
    if (this.#passed === 1) {
      if (this.#snapshot.round === this.rounds) return this.#set({ playing: false, over: true });
      if (!this.#snapshot.playing) return;
      this.#nextRound();
    }
    this.#frame = requestAnimationFrame(this.#step);
  };

  #nextRound(): void {
    this.#passed = 0;
    this.#set({ round: this.#snapshot.round + 1 });
  }

  #set(change: Partial<Snapshot>): void {
    this.#snapshot = { ...this.#snapshot, ...change };
    this.#tell(this.#changed);
  }

  #listen(listeners: Set<Listener>, listener: Listener): () => void {
    listeners.add(listener);
    return () => void listeners.delete(listener);
  }

  #tell(listeners: Set<Listener>): void {
    for (const listener of listeners) listener();
  }
}
