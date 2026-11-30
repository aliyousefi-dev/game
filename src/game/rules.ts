import {
  BOSS_ARENA_REGIONS,
  DAY1_DURATION,
  DAY2_DURATION,
  INITIAL_RING_RADIUS,
  NIGHTFARERS,
  NIGHTLORD_ARENA_SIZE,
  RARITY_COLORS,
  RELIC_BOONS,
  SANCTUARY_RING_RADIUS,
  SANCTUARY_X,
  SANCTUARY_Y,
  WEAPONS,
} from './constants';
import {
  BossRewardCard,
  EnemyEntity,
  GamePhase,
  NightfarerId,
  PlayerStats,
  RelicBoon,
  RingState,
  WeaponDef,
  WeaponInstance,
  WeaponRarity,
  WeaponViewItem,
} from './types';

export function createInitialPlayerStats(classId: NightfarerId): PlayerStats {
  const cfg = NIGHTFARERS[classId];
  return {
    level: 1,
    runes: 0,
    hp: cfg.maxHp,
    maxHp: cfg.maxHp,
    ghostHp: cfg.maxHp,
    fp: cfg.maxFp,
    maxFp: cfg.maxFp,
    stamina: cfg.maxStamina,
    maxStamina: cfg.maxStamina,
    flasks: 3,
    maxFlasks: 3,
    flaskHeal: Math.round(cfg.maxHp * 0.65),
    baseDamage: cfg.baseDamage,
    moveSpeed: cfg.moveSpeed,
    damageReduction: 0,
    staminaRegenMult: 1,
    critChance: 0.1,
    frostBuild: 0,
    bleedBuild: 0,
    lightningRoll: false,
    bladeEcho: false,
    lifestealOnKill: 0,
  };
}

export function computeLevelUpCost(level: number): number {
  return Math.round(95 + (level - 1) * 85 + Math.pow(level - 1, 1.45) * 32);
}

export function applyLevelUp(stats: PlayerStats): PlayerStats | null {
  const cost = computeLevelUpCost(stats.level);
  if (stats.runes < cost) {
    return null;
  }
  const nextLevel = stats.level + 1;
  const hpGain = 22;
  const fpGain = 12;
  const stamGain = 6;
  const newMaxHp = stats.maxHp + hpGain;
  const newMaxFp = stats.maxFp + fpGain;
  return {
    ...stats,
    level: nextLevel,
    runes: stats.runes - cost,
    maxHp: newMaxHp,
    hp: Math.min(newMaxHp, stats.hp + hpGain),
    ghostHp: Math.min(newMaxHp, stats.hp + hpGain),
    maxFp: newMaxFp,
    fp: Math.min(newMaxFp, stats.fp + fpGain),
    maxStamina: stats.maxStamina + stamGain,
    stamina: stats.maxStamina + stamGain,
    baseDamage: Math.round(stats.baseDamage * 1.15 + 3),
    flaskHeal: Math.round(newMaxHp * 0.62),
  };
}

export function applyBoonToStats(stats: PlayerStats, boonId: string): PlayerStats {
  const next = { ...stats };
  switch (boonId) {
    case 'erdtree_blessing':
      next.maxHp += 35;
      next.hp += 35;
      next.ghostHp += 35;
      next.damageReduction = Math.min(0.55, next.damageReduction + 0.12);
      break;
    case 'carian_echo':
      next.bladeEcho = true;
      break;
    case 'green_turtle':
      next.staminaRegenMult += 0.45;
      next.moveSpeed += 18;
      break;
    case 'hoarfrost_edge':
      next.frostBuild += 24;
      next.baseDamage = Math.round(next.baseDamage * 1.18);
      break;
    case 'lord_of_blood':
      next.bleedBuild += 24;
      next.baseDamage = Math.round(next.baseDamage * 1.16);
      next.critChance = Math.min(0.65, next.critChance + 0.08);
      break;
    case 'lightning_roll':
      next.lightningRoll = true;
      break;
    case 'crimson_seed':
      next.maxFlasks += 1;
      next.flasks += 1;
      next.flaskHeal += 30;
      break;
    case 'radagon_seal':
      next.baseDamage = Math.round(next.baseDamage * 1.28);
      next.critChance = Math.min(0.65, next.critChance + 0.15);
      break;
    case 'takers_cameo':
      next.lifestealOnKill += 8;
      break;
    case 'starlight_crest':
      next.maxFp += 36;
      next.fp = Math.min(next.maxFp, next.fp + 36);
      break;
  }
  return next;
}

export function rollBoonChoices(ownedIds: string[], rng: () => number = Math.random): RelicBoon[] {
  const pool = RELIC_BOONS.filter((b) => !ownedIds.includes(b.id));
  const source = pool.length >= 3 ? [...pool] : [...RELIC_BOONS];
  for (let i = source.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [source[i], source[j]] = [source[j], source[i]];
  }
  return source.slice(0, 3);
}

export function pickDistinctBossRegions(rng: () => number = Math.random) {
  const copy = [...BOSS_ARENA_REGIONS];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return {
    night1Region: copy[0],
    night2Region: copy[1],
  };
}

export function canSpendStamina(currentStamina: number, cost: number): boolean {
  return currentStamina >= Math.min(cost, 6) && currentStamina > 0;
}

export function computeDamage(
  baseDamage: number,
  comboMultiplier: number,
  isCrit: boolean,
  shieldBlocked: boolean
): number {
  let dmg = baseDamage * comboMultiplier;
  if (isCrit) {
    dmg *= 1.55;
  }
  if (shieldBlocked) {
    dmg *= 0.25;
  }
  return Math.max(1, Math.round(dmg));
}

export function applyStatusBuildup(
  currentMeter: number,
  buildupAmount: number,
  threshold = 100
): { newMeter: number; triggered: boolean } {
  if (buildupAmount <= 0) {
    return { newMeter: currentMeter, triggered: false };
  }
  const total = currentMeter + buildupAmount;
  if (total >= threshold) {
    return { newMeter: 0, triggered: true };
  }
  return { newMeter: total, triggered: false };
}

export function computeBleedBurst(targetMaxHp: number, isBoss: boolean): number {
  const pct = isBoss ? 0.11 : 0.24;
  return Math.max(18, Math.min(240, Math.round(targetMaxHp * pct)));
}

export function shouldEnemyAggro(distToPlayer: number, aggroRadius: number): boolean {
  return distToPlayer <= aggroRadius;
}

export function shouldEnemyLeash(distFromHome: number, leashRadius: number): boolean {
  return distFromHome > leashRadius;
}

export function isPointInsideSafeRing(
  x: number,
  y: number,
  ring: Pick<RingState, 'centerX' | 'centerY' | 'currentRadius'>
): boolean {
  const dx = x - ring.centerX;
  const dy = y - ring.centerY;
  return dx * dx + dy * dy <= ring.currentRadius * ring.currentRadius;
}

export function computeRingState(
  dayPhase: GamePhase,
  phaseElapsed: number,
  centerX = SANCTUARY_X,
  centerY = SANCTUARY_Y
): RingState {
  if (dayPhase === 'day1') {
    const t = Math.max(0, Math.min(1, phaseElapsed / DAY1_DURATION));
    const shrinkT = Math.max(0, (t - 0.22) / 0.78);
    const targetR = SANCTUARY_RING_RADIUS + 180;
    const radius = INITIAL_RING_RADIUS - (INITIAL_RING_RADIUS - targetR) * shrinkT;
    return {
      centerX,
      centerY,
      currentRadius: radius,
      targetRadius: targetR,
      phase: 'day1',
      phaseLabel: shrinkT > 0 ? "Day I · Night's Tide Closing" : 'Day I · Explore Limveld',
      phaseTimeLeft: Math.max(0, DAY1_DURATION - phaseElapsed),
      nightflameDps: 9,
      isShrinking: shrinkT > 0,
    };
  }

  if (dayPhase === 'night1') {
    const targetR = SANCTUARY_RING_RADIUS + 180;
    return {
      centerX,
      centerY,
      currentRadius: targetR,
      targetRadius: targetR,
      phase: 'night1',
      phaseLabel: 'Night I · Boss Awoken',
      phaseTimeLeft: 0,
      nightflameDps: 16,
      isShrinking: false,
    };
  }

  if (dayPhase === 'day2') {
    const t = Math.max(0, Math.min(1, phaseElapsed / DAY2_DURATION));
    const startR = 9800;
    const shrinkT = Math.max(0, (t - 0.18) / 0.82);
    const radius = startR - (startR - SANCTUARY_RING_RADIUS) * shrinkT;
    return {
      centerX,
      centerY,
      currentRadius: radius,
      targetRadius: SANCTUARY_RING_RADIUS,
      phase: 'day2',
      phaseLabel: shrinkT > 0 ? "Day II · Night's Tide Closing" : 'Day II · Hunt & Ascend',
      phaseTimeLeft: Math.max(0, DAY2_DURATION - phaseElapsed),
      nightflameDps: 14,
      isShrinking: shrinkT > 0,
    };
  }

  if (dayPhase === 'night2') {
    return {
      centerX,
      centerY,
      currentRadius: SANCTUARY_RING_RADIUS,
      targetRadius: SANCTUARY_RING_RADIUS,
      phase: 'night2',
      phaseLabel: 'Night II · Crucible of Night',
      phaseTimeLeft: 0,
      nightflameDps: 22,
      isShrinking: false,
    };
  }

  if (dayPhase === 'nightlord_gate') {
    return {
      centerX,
      centerY,
      currentRadius: SANCTUARY_RING_RADIUS + 140,
      targetRadius: SANCTUARY_RING_RADIUS + 140,
      phase: 'nightlord_gate',
      phaseLabel: 'Enter the Dark Window · Nightlord Gate Open',
      phaseTimeLeft: 0,
      nightflameDps: 16,
      isShrinking: false,
    };
  }

  const arenaCenter = NIGHTLORD_ARENA_SIZE / 2;
  return {
    centerX: arenaCenter,
    centerY: arenaCenter,
    currentRadius: 880,
    targetRadius: 880,
    phase: 'nightlord',
    phaseLabel: 'Nightlord Sovereign · Astral Abyss',
    phaseTimeLeft: 0,
    nightflameDps: 26,
    isShrinking: false,
  };
}

export function checkCircleOverlap(
  ax: number,
  ay: number,
  ar: number,
  bx: number,
  by: number,
  br: number
): boolean {
  const dx = bx - ax;
  const dy = by - ay;
  const rSum = ar + br;
  return dx * dx + dy * dy <= rSum * rSum;
}

export function normalizeAngleDiff(a: number, b: number): number {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return Math.abs(d);
}

export function checkArcHit(
  originX: number,
  originY: number,
  aimAngle: number,
  reach: number,
  halfArcRad: number,
  targetX: number,
  targetY: number,
  targetRadius: number
): boolean {
  const dx = targetX - originX;
  const dy = targetY - originY;
  const dist = Math.hypot(dx, dy);
  if (dist > reach + targetRadius) return false;
  if (dist < targetRadius + 10) return true;
  const angleToTarget = Math.atan2(dy, dx);
  return normalizeAngleDiff(angleToTarget, aimAngle) <= halfArcRad;
}

export function countActiveMobAttackers(enemies: Pick<EnemyEntity, 'isBoss' | 'state' | 'hasAttackToken'>[]): number {
  let count = 0;
  for (const e of enemies) {
    if (!e.isBoss && e.hasAttackToken && e.state !== 'dying') {
      count++;
    }
  }
  return count;
}

export function canClaimAttackToken(
  enemies: Pick<EnemyEntity, 'isBoss' | 'state' | 'hasAttackToken'>[],
  maxConcurrent = 4
): boolean {
  return countActiveMobAttackers(enemies) < maxConcurrent;
}

export function computeWeaponEffectiveAttack(
  playerBaseDamage: number,
  def: WeaponDef,
  upgradeLevel: number
): number {
  const upgradeMult = 1 + upgradeLevel * 0.25;
  return Math.max(1, Math.round((playerBaseDamage * 0.75 + def.baseAttack) * def.damageMult * upgradeMult));
}

export function computeWeaponUpgradeCost(rarity: WeaponRarity, currentUpgradeLevel: number): number {
  const rarityMult = rarity === 'legendary' ? 2.2 : rarity === 'epic' ? 1.6 : rarity === 'rare' ? 1.25 : 1.0;
  return Math.round((140 + currentUpgradeLevel * 180) * rarityMult);
}

export function buildWeaponViewItem(inst: WeaponInstance, playerBaseDamage: number): WeaponViewItem | null {
  const def = WEAPONS[inst.defId];
  if (!def) return null;
  return {
    uid: inst.uid,
    def,
    upgradeLevel: inst.upgradeLevel,
    effectiveAttack: computeWeaponEffectiveAttack(playerBaseDamage, def, inst.upgradeLevel),
    upgradeCost: computeWeaponUpgradeCost(def.rarity, inst.upgradeLevel),
  };
}

export function isSameClassWeaponPair(
  rightDef: WeaponDef | null | undefined,
  leftDef: WeaponDef | null | undefined
): boolean {
  if (!rightDef || !leftDef) return false;
  if (rightDef.weaponType === 'shield' || leftDef.weaponType === 'shield') return false;
  return rightDef.weaponType === leftDef.weaponType;
}

export function rollBossRewardCards(
  ownedBoonIds: string[],
  carriedWeaponIds: string[],
  preferredWeaponDropId?: string,
  rng: () => number = Math.random
): BossRewardCard[] {
  const allNonCommonWeapons = Object.values(WEAPONS).filter((w) => w.rarity !== 'common');
  const uncarriedWeapons = allNonCommonWeapons.filter((w) => !carriedWeaponIds.includes(w.id));
  const weaponPool = uncarriedWeapons.length >= 2 ? [...uncarriedWeapons] : [...allNonCommonWeapons];

  for (let i = weaponPool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [weaponPool[i], weaponPool[j]] = [weaponPool[j], weaponPool[i]];
  }

  let primaryWep: WeaponDef =
    (preferredWeaponDropId && WEAPONS[preferredWeaponDropId]) || weaponPool[0] || WEAPONS.moonveil;
  if (carriedWeaponIds.includes(primaryWep.id) && uncarriedWeapons.length > 0) {
    primaryWep = weaponPool[0];
  }

  const secondaryWep = weaponPool.find((w) => w.id !== primaryWep.id) || WEAPONS.starscourge_greatsword;

  const boonChoices = rollBoonChoices(ownedBoonIds, rng);
  const pickedBoon = boonChoices[0] || RELIC_BOONS[0];

  const blessingOptions: BossRewardCard[] = [
    {
      id: 'blessing_stones',
      kind: 'blessing',
      title: 'Somber Smithing Cache',
      subtitle: 'Armament Forging Blessing',
      description: 'Gain +2 Smithing Stones and +350 Runes to strengthen armaments in your Pause Gear menu.',
      blessingKind: 'stones',
      accentColor: '#c084fc',
    },
    {
      id: 'blessing_flask',
      kind: 'blessing',
      title: 'Sacred Tear Vessel',
      subtitle: 'Crimson Flask Blessing',
      description: 'Gain +1 Max Crimson Flask, restore all flasks, and boost Flask healing by +25 HP.',
      blessingKind: 'flask',
      accentColor: '#ef4444',
    },
    {
      id: 'blessing_vitality',
      kind: 'blessing',
      title: 'Runic Greatblood',
      subtitle: 'Permanent Attribute Blessing',
      description: 'Gain +28 Max HP, +12 Max FP, and +6 Base Attack Power permanently.',
      blessingKind: 'vitality',
      accentColor: '#fde047',
    },
  ];
  const blessingCard = blessingOptions[Math.floor(rng() * blessingOptions.length)];

  const wepCardA: BossRewardCard = {
    id: `wep_${primaryWep.id}`,
    kind: 'weapon',
    title: primaryWep.name,
    subtitle: `${RARITY_COLORS[primaryWep.rarity].label} ${primaryWep.weaponType.replace('_', ' ')}`,
    description: `${primaryWep.description} (${primaryWep.passiveBonus})`,
    weaponId: primaryWep.id,
    rarity: primaryWep.rarity,
    weaponType: primaryWep.weaponType,
    accentColor: primaryWep.accentColor,
  };

  const boonCard: BossRewardCard = {
    id: `boon_${pickedBoon.id}`,
    kind: 'boon',
    title: pickedBoon.name,
    subtitle: `Passive Relic · ${pickedBoon.category}`,
    description: pickedBoon.effectText,
    boonId: pickedBoon.id,
    accentColor: pickedBoon.accentColor,
  };

  const thirdCard: BossRewardCard =
    rng() < 0.55
      ? {
          id: `wep_${secondaryWep.id}`,
          kind: 'weapon',
          title: secondaryWep.name,
          subtitle: `${RARITY_COLORS[secondaryWep.rarity].label} ${secondaryWep.weaponType.replace('_', ' ')}`,
          description: `${secondaryWep.description} (${secondaryWep.passiveBonus})`,
          weaponId: secondaryWep.id,
          rarity: secondaryWep.rarity,
          weaponType: secondaryWep.weaponType,
          accentColor: secondaryWep.accentColor,
        }
      : blessingCard;

  return [wepCardA, boonCard, thirdCard];
}

