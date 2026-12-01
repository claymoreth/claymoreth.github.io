// EMBERFALL ISLE — config.js
// Every tuning value lives here so a retune is a one-line change.
// No imports, no network, plain classic script. Exposes window.CFG.
(function () {
  'use strict';

  var CFG = {
    // ---- canvas / view ----
    VIEW_W: 960,
    VIEW_H: 540,
    TILE: 40,                 // world tile size in px
    WORLD_TILES_X: 64,        // 64 * 40 = 2560 px wide
    WORLD_TILES_Y: 48,        // 48 * 40 = 1920 px tall

    // ---- clock ----
    // One full day = 240 s of game time. Hunger is sized so a full bar
    // lasts about 2.5 days of normal activity (survival-crafting rule:
    // a full bar lasts ~1-2 days; we are a touch generous so the first
    // day teaches gathering instead of punishing).
    DAY_LENGTH: 240,          // seconds per full day/night cycle
    DAY_FRACTION: 0.62,       // share of the cycle that is daylight
    DAWN_FRACTION: 0.05,      // dawn + dusk transitions at the edges
    START_TIME: 0.08,         // start just after dawn on day 1

    // ---- player ----
    PLAYER_SPEED: 150,        // px/s walking
    PLAYER_SPRINT: 232,       // px/s sprinting
    PLAYER_RADIUS: 13,
    PLAYER_HP_MAX: 100,
    PLAYER_HUNGER_MAX: 100,
    HUNGER_DRAIN_IDLE: 0.17, // per second at rest (100 / ~590 s)
    HUNGER_DRAIN_MOVE: 0.24, // per second while walking
    HUNGER_DRAIN_SPRINT: 0.55, // per second while sprinting
    HUNGER_WARN: 30,          // warning threshold (30%)
    STARVE_DPS: 0.25,         // 1 HP per 4 s at empty hunger
    REGEN_NEAR_FIRE: 0.9,     // HP/s near a lit campfire while fed
    SWING_TIME: 0.45,         // seconds per gather swing (bare hands)
    SWING_TIME_AXE: 0.30,     // with the stone axe
    REACH: 96,                // gather / interact reach in px

    // ---- food ----
    BERRY_HUNGER: 12,
    BERRY_HP: 1,
    FISH_RAW_HUNGER: 8,
    FISH_COOKED_HUNGER: 30,
    FISH_COOKED_HP: 6,

    // ---- gather nodes ----
    TREE_HP: 3,               // swings to fell (2 with axe damage 2)
    TREE_WOOD: 3,             // wood per tree
    ROCK_HP: 4,
    ROCK_STONE: 3,
    BUSH_HP: 1,
    BUSH_BERRY: 2,
    FISH_TIME: 1.5,           // seconds to land a fish
    NODE_REGROW: 150,         // seconds before a felled tree / mined rock regrows

    // ---- crafting (atomic recipes: validate all, then consume + add) ----
    RECIPES: [
      { id: 'axe',      name: 'Stone Axe',   cost: { wood: 3, stone: 2 }, kind: 'tool',
        desc: 'Chop twice as fast. Opens the stone tier.' },
      { id: 'torch',    name: 'Torch',       cost: { wood: 2 }, kind: 'tool',
        desc: 'Portable light. Wolves keep their distance.' },
      { id: 'campfire', name: 'Campfire',    cost: { wood: 5, stone: 3 }, kind: 'build',
        desc: 'Warmth, light and cooking. Heals you nearby.' },
      { id: 'wall',     name: 'Wooden Wall', cost: { wood: 4 }, kind: 'build',
        desc: 'Blocks wolves. Build a ring before dark.' },
      { id: 'spike',    name: 'Spike Trap',  cost: { wood: 3, stone: 2 }, kind: 'build',
        desc: 'Hurts wolves that step on it.' },
      { id: 'cooked',   name: 'Cooked Fish', cost: { rawFish: 1 }, kind: 'cook',
        desc: 'Cook at a campfire. +30 hunger, +6 health.' },
    ],

    // ---- structures ----
    CAMPFIRE_LIGHT: 170,      // light radius in px
    CAMPFIRE_HEAL_RADIUS: 130,
    TORCH_LIGHT: 120,
    WALL_HP: 40,
    SPIKE_DAMAGE: 14,
    WALL_W: 40, WALL_H: 40,   // wall footprint (one tile)

    // ---- wolves (FSM: patrol / stalk / chase / attack / flee) ----
    WOLF_SPEED_PATROL: 42,
    WOLF_SPEED_CHASE: 132,
    WOLF_SPEED_FLEE: 170,
    WOLF_HP: 30,
    WOLF_BITE: 12,            // damage per bite
    WOLF_BITE_CD: 0.9,        // seconds between bites
    WOLF_PERCEIVE_DAY: 170,   // notice the player within this range by day
    WOLF_PERCEIVE_NIGHT: 330, // and within this range at night
    WOLF_GIVE_UP: 430,        // lose interest beyond this range (hysteresis)
    WOLF_ATTACK_RANGE: 36,
    WOLF_FEAR_FIRE: 150,      // flee when inside a campfire light radius
    WOLF_SPAWN_PER_DAY: 1,    // extra wolf each night, capped below
    WOLF_MAX: 6,
    WOLF_REPEL_SCORE: 25,     // score for driving a wolf off

    // ---- deer (passive, flees) ----
    DEER_SPEED: 95,
    DEER_FLEE_RANGE: 120,

    // ---- weather ----
    RAIN_CHANCE: 0.22,        // chance a rain shower starts each day
    RAIN_MIN: 25, RAIN_MAX: 55, // shower length in seconds
    WIND_MAX: 26,             // px/s drift applied to rain streaks

    // ---- camera ----
    CAM_RATE: 6.0,            // exponential smoothing rate
    CAM_DEADZONE_X: 56,
    CAM_DEADZONE_Y: 40,
    CAM_LOOKAHEAD: 44,        // px ahead of the player's motion
    SHAKE_DECAY: 1.4,         // trauma lost per second

    // ---- score ----
    SCORE_DAY: 100,           // per day survived
    SCORE_CRAFT: 10,          // per item crafted
    SCORE_GATHER: 1,          // per resource gathered
    SCORE_FISH: 5,

    // ---- seeds ----
    DEFAULT_SEED: 20261130,   // fixed seed used by the screenshot poses
  };

  window.CFG = CFG;
})();
