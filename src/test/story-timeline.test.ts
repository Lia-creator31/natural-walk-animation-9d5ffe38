import { describe, expect, it } from "vitest";

import {
  ANIMAL_SPECS,
  STORY_DURATION,
  STORY_SCENES,
  WALK_END,
  FACE_READY,
  FINALE_START,
  COVER_START,
  HERO_BUTTERFLY_SIZE,
  WALK_LEG_SWING,
  WALK_DISTANCE,
  WALK_STEPS,
  WALK_FOOT_LIFT,
  evaluateCoupleState,
  evaluateHeroButterflyProgress,
  evaluateFootState,
  evaluateWalkingVertex,
  getSceneIndexAt,
  wrapStoryTime,
} from "@/lib/story-timeline";

describe("3D Garden Story Timeline", () => {
  it("covers all 5 scenes continuously from 0s to STORY_DURATION", () => {
    expect(STORY_SCENES).toHaveLength(5);
    expect(STORY_SCENES[0]?.start).toBe(0);
    expect(STORY_SCENES[4]?.end).toBe(STORY_DURATION);
    for (let i = 1; i < STORY_SCENES.length; i++) {
      expect(STORY_SCENES[i]?.start).toBe(STORY_SCENES[i - 1]?.end);
    }
  });

  it("maps timestamps to the matching scene from walking through finale", () => {
    expect(getSceneIndexAt(0.5)).toBe(0); // Berjalan 6 Langkah
    expect(getSceneIndexAt(2.8)).toBe(1); // Berhadapan
    expect(getSceneIndexAt(5)).toBe(2); // Hewan Berdatangan
    expect(getSceneIndexAt(9)).toBe(3); // Kupu-Kupu Menari
    expect(getSceneIndexAt(11.5)).toBe(4); // Penutup
  });

  it("walks exactly 6 forward steps in Scene 1 then stops and faces each other in Scene 2", () => {
    expect(WALK_STEPS).toBe(6);
    const startWalk = evaluateCoupleState(0);
    const midWalk = evaluateCoupleState(WALK_END / 2);
    const endWalk = evaluateCoupleState(WALK_END);
    const midTurn = evaluateCoupleState(WALK_END + 0.48);
    const facing = evaluateCoupleState(6.0);

    expect(startWalk.stepCount).toBe(0);
    expect(midWalk.stepCount).toBeCloseTo(3, 5);
    expect(endWalk.stepCount).toBe(6);
    expect(startWalk.walkOpacity).toBe(1);
    expect(startWalk.facingOpacity).toBe(0);
    expect(midWalk.walkZ).toBeGreaterThan(startWalk.walkZ);
    expect(endWalk.walkZ).toBeGreaterThan(midWalk.walkZ);

    // Smooth pivot transition right after step 6
    expect(midTurn.walkOpacity).toBeGreaterThan(0);
    expect(midTurn.facingOpacity).toBeGreaterThan(0);
    // Fully standing face-to-face before animals arrive
    expect(facing.walkOpacity).toBe(0);
    expect(facing.facingOpacity).toBe(1);
  });

  it("brings fawns, rabbits, and squirrel in once the couple is standing face-to-face", () => {
    const earliest = Math.min(...ANIMAL_SPECS.map((a) => a.enterAt));
    const latest = Math.max(...ANIMAL_SPECS.map((a) => a.arriveAt));
    expect(earliest).toBe(FACE_READY);
    expect(evaluateCoupleState(earliest).facingOpacity).toBe(1);
    for (const animal of ANIMAL_SPECS) expect(animal.enterAt).toBe(FACE_READY);
    expect(latest).toBeLessThanOrEqual(STORY_SCENES[2]?.end ?? 0);
    const kinds = new Set(ANIMAL_SPECS.map((a) => a.kind));
    expect(kinds).toEqual(new Set(["fawn", "rabbit", "squirrel"]));
    for (const fawn of ANIMAL_SPECS.filter((a) => a.kind === "fawn")) {
      expect(fawn.endZ).toBeGreaterThan(0);
      expect(fawn.groundOffset).toBeLessThan(0);
    }
  });

  it("closes the story with a normal-sized butterfly that slowly covers the lens", () => {
    expect(HERO_BUTTERFLY_SIZE).toBeLessThanOrEqual(0.65);
    expect(evaluateHeroButterflyProgress(4).visible).toBe(false);
    expect(evaluateHeroButterflyProgress(10.2).enterProgress).toBe(1);

    // Nothing sudden at the very start of the finale: still normal-sized and still far away
    expect(evaluateHeroButterflyProgress(FINALE_START).approachProgress).toBe(0);
    expect(evaluateHeroButterflyProgress(FINALE_START).coverProgress).toBe(0);
    expect(evaluateHeroButterflyProgress(COVER_START).coverProgress).toBe(0);

    // Halfway through the finale it is still only part-way across the frame
    const mid = (COVER_START + STORY_DURATION) / 2;
    expect(evaluateHeroButterflyProgress(mid).coverProgress).toBeLessThan(0.85);

    // Fully covered exactly on the held end frame, then held
    expect(evaluateHeroButterflyProgress(STORY_DURATION).approachProgress).toBe(1);
    expect(evaluateHeroButterflyProgress(STORY_DURATION).coverProgress).toBe(1);
    expect(evaluateHeroButterflyProgress(STORY_DURATION).loopFade).toBe(1);
  });

  it("raises feet slightly more without changing the sideways swing", () => {
    expect(WALK_FOOT_LIFT).toBe(0.045);
    expect(WALK_LEG_SWING).toBe(0.004);
    expect(WALK_END).toBe(2.4);
  });

  it("wraps looped playback timestamps cleanly", () => {
    expect(wrapStoryTime(STORY_DURATION + 1.5)).toBeCloseTo(1.5, 5);
    expect(wrapStoryTime(-1)).toBeCloseTo(STORY_DURATION - 1, 5);
  });

  it("keeps a supporting foot fixed on the ground while the body advances", () => {
    const early = evaluateFootState(0.2);
    const late = evaluateFootState(0.8);
    expect(early.lift).toBe(0);
    expect(late.lift).toBe(0);
    expect(early.z + 0.2 * WALK_DISTANCE / 6).toBeCloseTo(late.z + 0.8 * WALK_DISTANCE / 6, 8);
  });

  it("alternates the moving foot while the other foot supports each person", () => {
    expect(evaluateFootState(0.5).lift).toBe(0);
    expect(evaluateFootState(0.5, true).lift).toBeCloseTo(WALK_FOOT_LIFT);
    expect(evaluateFootState(1.5).lift).toBeCloseTo(WALK_FOOT_LIFT);
    expect(evaluateFootState(1.5, true).lift).toBe(0);
  });

  it("alternates left and right feet for both front-facing newlyweds across all six steps", () => {
    for (const person of [{ leftU: 0.18, rightU: 0.31 }, { leftU: 0.6, rightU: 0.7 }]) {
      for (let step = 0; step < 6; step++) {
        const t = (step + 0.5) * WALK_END / 6;
        const left = evaluateWalkingVertex(person.leftU, 0.01, t);
        const right = evaluateWalkingVertex(person.rightU, 0.01, t);
        const [planted, moving] = step % 2 === 0 ? [left, right] : [right, left];
        expect(planted.y).toBeCloseTo(0);
        expect(planted.x).toBeCloseTo(0);
        expect(moving.y).toBeGreaterThan(WALK_FOOT_LIFT * 0.7);
      }
    }
  });

  it("keeps faces, hands and bouquet rigid while the legs move", () => {
    const t = 0.5 * WALK_END / 6;
    for (const [u, v] of [[0.25, 0.9], [0.45, 0.42], [0.9, 0.45], [0.7, 0.85]] as const) {
      expect(Math.abs(evaluateWalkingVertex(u, v, t).y)).toBeLessThan(0.03);
      expect(evaluateWalkingVertex(u, v, t).z).toBeCloseTo(0);
    }
  });

  it("settles both feet after step six without whole-body floating or rocking", () => {
    for (const opposite of [false, true]) {
      expect(evaluateFootState(6, opposite).lift).toBe(0);
      expect(evaluateFootState(6, opposite).z).toBeCloseTo(0);
    }
    expect(evaluateCoupleState(1.5).walkYOffset).toBe(0);
    expect(evaluateCoupleState(1.5).walkSway).toBe(0);
    expect(evaluateWalkingVertex(0.31, 0.01, WALK_END).y).toBeCloseTo(0);
  });
});