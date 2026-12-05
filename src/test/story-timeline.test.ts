import { describe, expect, it } from "vitest";

import {
  ANIMAL_SPECS,
  STORY_DURATION,
  STORY_SCENES,
  WALK_END,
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
    expect(getSceneIndexAt(0.5)).toBe(0); // Berjalan 8 Langkah
    expect(getSceneIndexAt(5.2)).toBe(1); // Berhadapan
    expect(getSceneIndexAt(8.5)).toBe(2); // Hewan Berdatangan
    expect(getSceneIndexAt(13.0)).toBe(3); // Kupu-Kupu Menari
    expect(getSceneIndexAt(16.8)).toBe(4); // Penutup
  });

  it("walks exactly 4 forward steps in Scene 1 then stops and faces each other in Scene 2", () => {
    expect(WALK_STEPS).toBe(4);
    const startWalk = evaluateCoupleState(0);
    const midWalk = evaluateCoupleState(WALK_END / 2);
    const endWalk = evaluateCoupleState(WALK_END);
    const midTurn = evaluateCoupleState(WALK_END + 0.48);
    const facing = evaluateCoupleState(6.0);

    expect(startWalk.stepCount).toBe(0);
    expect(midWalk.stepCount).toBeCloseTo(2, 5);
    expect(endWalk.stepCount).toBe(4);
    expect(startWalk.walkOpacity).toBe(1);
    expect(startWalk.facingOpacity).toBe(0);
    expect(midWalk.walkZ).toBeGreaterThan(startWalk.walkZ);
    expect(endWalk.walkZ).toBeGreaterThan(midWalk.walkZ);

    // Smooth pivot transition right after step 8
    expect(midTurn.walkOpacity).toBeGreaterThan(0);
    expect(midTurn.facingOpacity).toBeGreaterThan(0);
    // Fully standing face-to-face before animals arrive
    expect(facing.walkOpacity).toBe(0);
    expect(facing.facingOpacity).toBe(1);
  });

  it("brings fawns, rabbits, and squirrel in once the couple is standing face-to-face", () => {
    const earliest = Math.min(...ANIMAL_SPECS.map((a) => a.enterAt));
    const latest = Math.max(...ANIMAL_SPECS.map((a) => a.arriveAt));
    expect(earliest).toBeGreaterThanOrEqual(6.0);
    expect(latest).toBeLessThanOrEqual(STORY_SCENES[2]?.end ?? 0);
    const kinds = new Set(ANIMAL_SPECS.map((a) => a.kind));
    expect(kinds).toEqual(new Set(["fawn", "rabbit", "squirrel"]));
    for (const fawn of ANIMAL_SPECS.filter((a) => a.kind === "fawn")) {
      expect(fawn.endZ).toBeGreaterThan(0);
      expect(fawn.groundOffset).toBeLessThan(0);
    }
  });

  it("keeps hero butterfly hidden early, enters in Scene 4, and stays dancing in the garden through Scene 5 without zooming into the lens", () => {
    expect(evaluateHeroButterflyProgress(4.0).visible).toBe(false);
    const scene4 = evaluateHeroButterflyProgress(14.0);
    expect(scene4.visible).toBe(true);
    expect(scene4.enterProgress).toBeGreaterThan(0.5);
    expect(scene4.approachProgress).toBe(0);

    const finale = evaluateHeroButterflyProgress(17.4);
    expect(finale.approachProgress).toBe(0);
    expect(finale.hoverProgress).toBe(0);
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
    expect(early.z + 0.2 * WALK_DISTANCE / 4).toBeCloseTo(late.z + 0.8 * WALK_DISTANCE / 4, 8);
  });

  it("alternates the moving foot while the other foot supports each person", () => {
    expect(evaluateFootState(0.5).lift).toBe(0);
    expect(evaluateFootState(0.5, true).lift).toBeCloseTo(WALK_FOOT_LIFT);
    expect(evaluateFootState(1.5).lift).toBeCloseTo(WALK_FOOT_LIFT);
    expect(evaluateFootState(1.5, true).lift).toBe(0);
  });

  it("alternates left and right feet for both front-facing newlyweds across all eight steps", () => {
    for (const person of [{ leftU: 0.18, rightU: 0.31 }, { leftU: 0.6, rightU: 0.7 }]) {
      for (let step = 0; step < 4; step++) {
        const t = (step + 0.5) * WALK_END / 4;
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
    const t = 0.5 * WALK_END / 4;
    for (const [u, v] of [[0.25, 0.9], [0.45, 0.42], [0.9, 0.45], [0.7, 0.85]] as const) {
      expect(Math.abs(evaluateWalkingVertex(u, v, t).y)).toBeLessThan(0.03);
      expect(evaluateWalkingVertex(u, v, t).z).toBeCloseTo(0);
    }
  });

  it("settles both feet after step eight without whole-body floating or rocking", () => {
    for (const opposite of [false, true]) {
      expect(evaluateFootState(8, opposite).lift).toBe(0);
      expect(evaluateFootState(8, opposite).z).toBeCloseTo(0);
    }
    expect(evaluateCoupleState(1.5).walkYOffset).toBe(0);
    expect(evaluateCoupleState(1.5).walkSway).toBe(0);
    expect(evaluateWalkingVertex(0.31, 0.01, WALK_END).y).toBeCloseTo(0);
  });
});