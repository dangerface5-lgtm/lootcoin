// Hovedfilen som kobler sammen 3D-verdenen, minikartet, tastatur/mus,
// skjulte overraskelser, spillregler og db.js.

import { createMemoryDeck, getMemoryReward, getReactionReward, getStarCatchReward } from './game/arcade.js?v=23';
import { createCannonGame, getBotMaxBet, getNextBotBetTier } from './game/cannon.js?v=45';
import { createGokartGame } from './game/gokart.js?v=64';
import {
  ESCAPE_ROOMS,
  computeAdaptiveTier,
  generateEscapeRun,
  getRoomById,
  getTierMeta,
  loadEscapeSkill,
  updateEscapeSkillAfterRun,
} from './game/escape.js?v=65';
import { createEscapeWorld3D } from './game/escape3d.js?v=74';
import { createJungleGame3D } from './game/jungle3d.js?v=74';
import { createBombermanGame3D } from './game/bomberman2d.js?v=122';
import {
  ACHIEVEMENTS,
  buildBomberRoomUrl,
  buildReferralUrl,
  checkIncomingReferral,
  claimDailyReward,
  generateRoomCode,
  getDailyState,
  getIncomingRoomCode,
  getLeaderboard,
  getOrCreateRefCode,
  getViralStats,
  recordBomberKill,
  recordBomberProgress,
  recordLevelBadge,
  shareOrCopyUrl,
  shareResultCard,
} from './services/viral.js?v=115';
import { CASINO_BETS, SLOT_SYMBOLS, flipCasinoCoin, spinSlotMachine } from './game/casino.js';
import { createFishingController } from './game/fishing.js?v=20';
import { DECOR_ITEMS, DEFAULT_DECOR, DEFAULT_DECOR_POSITIONS, LT_PRESTIGE_PREVIEW } from './game/decorConfig.js?v=47';
import {
  CLOTHING_COLORS,
  GENDERS,
  HATS,
  HAT_COLORS,
  OUTFITS_BY_GENDER,
  SKIN_TONES,
  normalizeAppearance,
} from './game/characterConfig.js';
import {
  MARKET_TRADES,
  canAffordTrade,
  formatResourceBundle,
} from './game/marketConfig.js?v=123';
import {
  createDefaultQuests,
  getPlayerTitle,
  getQuestDefinition,
  getXpForNextLevel,
  pickReplacementQuest,
} from './game/questsConfig.js';
import {
  LOOT_DISTRICTS,
  QUEST_ITEMS,
  TOWN_NPCS,
  getDistrictById,
} from './game/npcConfig.js?v=25';
import { createLootWorld3D } from './game/lootWorld3d.js?v=116';
import { createMallWorld3D } from './game/mall3d.js?v=74';
import {
  GEAR_ITEMS,
  PETS,
  PET_FOOD_ITEMS,
  PET_HAPPY_THRESHOLD,
  PET_HUNGER_DRAIN_PER_RUN,
  getEquippedSpeedMultiplier,
  getPetBonus,
} from './game/shopConfig.js?v=53';
import { createMinimap } from './game/minimap.js?v=75';
import { getHolidayInfo } from './game/seasons.js?v=63';
import { createSlide3D } from './game/slide3d.js?v=23';
import {
  createInitialState,
  formatUpgradeCost,
  getBuildingName,
  getUpgradeButtonLabel,
  getUpgradeCost,
} from './game/state.js?v=23';
import { createWorld3D } from './game/world3d.js?v=118';
import { BOMBER_PORTAL, CANNON_PORTAL, ESCAPE_PORTAL, GATES, GOKART_PORTAL, ISLAND_UNLOCK, JUNGLE_PORTAL, LOOT_PORTALS, SLIDE_PORTAL, SURPRISE_SPOTS, TOWN_HALL_SPOT, getPortalByDistrict, getZoneById } from './game/worldConfig.js?v=75';
import {
  MIN_PROPOSAL_LEVEL,
  applyIncomingProposal,
  decideProposal,
  formatProposalCooldown,
  getLocalProposals,
  getPendingProposalNotifications,
  getWeeklyCooldownMs,
  loadProposals,
  markProposalNotified,
  submitProposal,
  subscribeProposals,
  toggleProposalVote,
} from './services/proposals.js?v=62';
import { clearAdminLog, getAdminLog, recordAdminPlayerSeen } from './services/adminLog.js?v=24';
import { createAudioEngine } from './services/audio.js?v=20';
import { sendChatMessage, subscribeToChat } from './services/chat.js?v=62';
import { censorText, sanitizeDisplayName } from './services/moderation.js?v=20';
import {
  SERVER_REGIONS,
  broadcastBomberEvent,
  broadcastCannonEvent,
  broadcastChatMessage,
  broadcastEscapeEvent,
  broadcastFriendEvent,
  broadcastJungleEvent,
  broadcastKartEvent,
  broadcastPlotInvite,
  broadcastProposalEvent,
  connectMultiplayer,
  getMultiplayerInfo,
  updateLocalPresence,
} from './services/multiplayer.js?v=75';
import {
  getLanguagePreference,
  setLanguagePreference,
  t,
} from './services/i18n.js?v=49';
import {
  getAuthUser,
  getBuildings,
  getCloudSyncStatus,
  getEntitlements,
  getInventory,
  getPlayer,
  grantEntitlement,
  initAuthSession,
  pullCloudSave,
  pushCloudSaveNow,
  recordMinigameScore,
  saveBuilding,
  savePlayer,
  signInWithEmail,
  signOutUser,
  signUpWithEmail,
  subscribeToSyncStatus,
  upsertInventoryItem,
} from './services/db.js?v=37';

const ROUND_SECONDS = 20;
const LOOT_SECONDS = 55;
const COOLDOWN_SECONDS = 30;
const RESOURCES_ON_ISLAND = 5;

// Henter HTML-elementene fra index.html
const worldContainer = document.getElementById('world-container');
const minimapCanvas = document.getElementById('minimap-canvas');
const minimapObjectiveEl = document.getElementById('minimap-objective');
const zoneNameEl = document.getElementById('zone-name');
const woodCountEl = document.getElementById('wood-count');
const stoneCountEl = document.getElementById('stone-count');
const copperCountEl = document.getElementById('copper-count');
const coinsCountEl = document.getElementById('coins-count');
const playerTitleEl = document.getElementById('player-title');
const playerLevelEl = document.getElementById('player-level');
const playerXpTextEl = document.getElementById('player-xp-text');
const xpBarFillEl = document.getElementById('xp-bar-fill');
const questsBtn = document.getElementById('quests-btn');
const questsBadgeEl = document.getElementById('quests-badge');
const questsModalEl = document.getElementById('quests-modal');
const closeQuestsBtn = document.getElementById('close-quests-btn');
const questsListEl = document.getElementById('quests-list');
const buildingNameEl = document.getElementById('building-name');
const buildingLevelEl = document.getElementById('building-level');
const upgradeCostEl = document.getElementById('upgrade-cost');
const upgradeBtn = document.getElementById('upgrade-btn');
const gameTimerEl = document.getElementById('game-timer');
const roundScoreEl = document.getElementById('round-score');
const startGameBtn = document.getElementById('start-game-btn');
const startLootBtn = document.getElementById('start-loot-btn');
const lootQuestBadgeEl = document.getElementById('loot-quest-badge');
const statusMessageEl = document.getElementById('status-message');
const lootOverlayEl = document.getElementById('loot-overlay');
const mallOverlayEl = document.getElementById('mall-overlay');
const mallStageEl = document.getElementById('mall-stage');
const mallCoinsCountEl = document.getElementById('mall-coins-count');
const mallNearLabelEl = document.getElementById('mall-near-label');
const exitMallBtn = document.getElementById('exit-mall-btn');
const lootStageEl = document.getElementById('loot-stage');
const lootMapCanvasEl = document.getElementById('loot-map-canvas');
const lootObjectiveEl = document.getElementById('loot-objective');
const lootTimerEl = document.getElementById('loot-timer');
const lootScoreEl = document.getElementById('loot-score');
const lootRemainingEl = document.getElementById('loot-remaining');
const lootChatBtn = document.getElementById('loot-chat-btn');
const exitLootBtn = document.getElementById('exit-loot-btn');
const confirmExitLootModalEl = document.getElementById('confirm-exit-loot-modal');
const cancelExitLootBtn = document.getElementById('cancel-exit-loot-btn');
const confirmExitLootBtn = document.getElementById('confirm-exit-loot-btn');
const marketModalEl = document.getElementById('market-modal');
const closeMarketBtn = document.getElementById('close-market-btn');
const marketTradesEl = document.getElementById('market-trades');
const gearShopModalEl = document.getElementById('gear-shop-modal');
const gearShopTitleEl = document.getElementById('gear-shop-title');
const gearShopSubEl = document.getElementById('gear-shop-sub');
const closeGearShopBtn = document.getElementById('close-gear-shop-btn');
const gearShopListEl = document.getElementById('gear-shop-list');
const mallBreadcrumbEl = document.getElementById('mall-breadcrumb');
const mallBackBtn = document.getElementById('mall-back-btn');
const mallShopBadgeEl = document.getElementById('mall-shop-badge');
const mallHallGridEl = document.getElementById('mall-hall-grid');
const characterBtn = document.getElementById('character-btn');
const characterModalEl = document.getElementById('character-modal');
const closeCharacterBtn = document.getElementById('close-character-btn');
const characterOptionsEl = document.getElementById('character-options');
const decorBtn = document.getElementById('decor-btn');
const decorModalEl = document.getElementById('decor-modal');
const closeDecorBtn = document.getElementById('close-decor-btn');
const decorListEl = document.getElementById('decor-list');
const decorResetPosBtn = document.getElementById('decor-reset-pos-btn');
const decorMoveBannerEl = document.getElementById('decor-move-banner');
const decorMoveTextEl = document.getElementById('decor-move-text');
const decorMoveDoneBtn = document.getElementById('decor-move-done-btn');
const animalNameModalEl = document.getElementById('animal-name-modal');
const animalNameIconEl = document.getElementById('animal-name-icon');
const animalNameTitleEl = document.getElementById('animal-name-title');
const animalNameTextEl = document.getElementById('animal-name-text');
const animalNameFormEl = document.getElementById('animal-name-form');
const animalNameInputEl = document.getElementById('animal-name-input');
const animalNameErrorEl = document.getElementById('animal-name-error');
const animalNameCancelBtn = document.getElementById('animal-name-cancel-btn');
const menuBtn = document.getElementById('menu-btn');
const menuModalEl = document.getElementById('menu-modal');
const closeMenuBtn = document.getElementById('close-menu-btn');
const resumeGameBtn = document.getElementById('resume-game-btn');
const menuCharacterBtn = document.getElementById('menu-character-btn');
const menuAuthBtn = document.getElementById('menu-auth-btn');
const accountPillBtn = document.getElementById('account-pill-btn');
const authModalEl = document.getElementById('auth-modal');
const closeAuthBtn = document.getElementById('close-auth-btn');
const authSignedOutViewEl = document.getElementById('auth-signed-out-view');
const authSignedInViewEl = document.getElementById('auth-signed-in-view');
const authTabLoginBtn = document.getElementById('auth-tab-login');
const authTabSignupBtn = document.getElementById('auth-tab-signup');
const authFormEl = document.getElementById('auth-form');
const authNameWrapEl = document.getElementById('auth-name-wrap');
const authNameInputEl = document.getElementById('auth-name-input');
const authEmailInputEl = document.getElementById('auth-email-input');
const authPasswordInputEl = document.getElementById('auth-password-input');
const authSubmitBtn = document.getElementById('auth-submit-btn');
const authGuestNoteEl = document.getElementById('auth-guest-note');
const authSyncBoxEl = document.getElementById('auth-sync-box');
const authUserEmailEl = document.getElementById('auth-user-email');
const authSyncTextEl = document.getElementById('auth-sync-text');
const authSyncTimeEl = document.getElementById('auth-sync-time');
const authPullBtn = document.getElementById('auth-pull-btn');
const authPushBtn = document.getElementById('auth-push-btn');
const authLogoutBtn = document.getElementById('auth-logout-btn');
const authFeedbackEl = document.getElementById('auth-feedback');
const menuAdminBtn = document.getElementById('menu-admin-btn');
const arcadeModalEl = document.getElementById('arcade-modal');
const closeArcadeBtn = document.getElementById('close-arcade-btn');
const arcadeTabMemoryBtn = document.getElementById('arcade-tab-memory');
const arcadeTabReactionBtn = document.getElementById('arcade-tab-reaction');
const arcadeTabStarsBtn = document.getElementById('arcade-tab-stars');
const arcadeTabCannonBtn = document.getElementById('arcade-tab-cannon');
const arcadeMemoryViewEl = document.getElementById('arcade-memory-view');
const arcadeReactionViewEl = document.getElementById('arcade-reaction-view');
const arcadeStarsViewEl = document.getElementById('arcade-stars-view');
const arcadeCannonViewEl = document.getElementById('arcade-cannon-view');
const cannonPlayBotBtn = document.getElementById('cannon-play-bot-btn');
const cannonOverlayEl = document.getElementById('cannon-overlay');
const cannonStageEl = document.getElementById('cannon-stage');
const cannonOppNameEl = document.getElementById('cannon-opp-name');
const cannonOppHpEl = document.getElementById('cannon-opp-hp');
const cannonMyNameEl = document.getElementById('cannon-my-name');
const cannonMyHpEl = document.getElementById('cannon-my-hp');
const exitCannonBtn = document.getElementById('exit-cannon-btn');
const cannonLeftBtn = document.getElementById('cannon-left-btn');
const cannonFireBtn = document.getElementById('cannon-fire-btn');
const cannonRightBtn = document.getElementById('cannon-right-btn');
const cannonHudPotEl = document.getElementById('cannon-hud-pot');
const cannonInviteModalEl = document.getElementById('cannon-invite-modal');
const cannonInviteTitleEl = document.getElementById('cannon-invite-title');
const cannonInviteTextEl = document.getElementById('cannon-invite-text');
const cannonInvitePotBoxEl = document.getElementById('cannon-invite-pot-box');
const cannonInviteEachEl = document.getElementById('cannon-invite-each');
const cannonInvitePotEl = document.getElementById('cannon-invite-pot');
const cannonInviteErrorEl = document.getElementById('cannon-invite-error');
const cannonInviteAcceptBtn = document.getElementById('cannon-invite-accept-btn');
const cannonInviteCounterBtn = document.getElementById('cannon-invite-counter-btn');
const cannonInviteDeclineBtn = document.getElementById('cannon-invite-decline-btn');
const cannonBetModalEl = document.getElementById('cannon-bet-modal');
const cannonBetTitleEl = document.getElementById('cannon-bet-title');
const cannonBetSubtitleEl = document.getElementById('cannon-bet-subtitle');
const cannonBetBalanceEl = document.getElementById('cannon-bet-balance');
const cannonBetInputEl = document.getElementById('cannon-bet-input');
const cannonBetEachEl = document.getElementById('cannon-bet-each');
const cannonBetPotEl = document.getElementById('cannon-bet-pot');
const cannonBetErrorEl = document.getElementById('cannon-bet-error');
const cannonBetCancelBtn = document.getElementById('cannon-bet-cancel-btn');
const cannonBetConfirmBtn = document.getElementById('cannon-bet-confirm-btn');
const cannonModeTabsEl = document.getElementById('cannon-mode-tabs');
const cannonModeBotBtn = document.getElementById('cannon-mode-bot-btn');
const cannonModePlayersBtn = document.getElementById('cannon-mode-players-btn');
const cannonOpponentPickerEl = document.getElementById('cannon-opponent-picker');
const cannonOpponentListEl = document.getElementById('cannon-opponent-list');
const cannonBotLimitNoteEl = document.getElementById('cannon-bot-limit-note');
const cannonBetPresetBtns = Array.from(document.querySelectorAll('.cannon-bet-preset'));
const memoryMovesEl = document.getElementById('memory-moves');
const memoryPairsEl = document.getElementById('memory-pairs');
const memoryGridEl = document.getElementById('memory-grid');
const memoryRestartBtn = document.getElementById('memory-restart-btn');
const reactionPadEl = document.getElementById('reaction-pad');
const reactionBestEl = document.getElementById('reaction-best');
const starsTimeEl = document.getElementById('stars-time');
const starsScoreEl = document.getElementById('stars-score');
const starsGridEl = document.getElementById('stars-grid');
const starsStartBtn = document.getElementById('stars-start-btn');
const arcadeResultEl = document.getElementById('arcade-result');
const adminModalEl = document.getElementById('admin-modal');
const closeAdminBtn = document.getElementById('close-admin-btn');
const adminStatsEl = document.getElementById('admin-stats');
const adminAudienceEl = document.getElementById('admin-audience');
const adminSearchEl = document.getElementById('admin-search');
const adminExportBtn = document.getElementById('admin-export-btn');
const adminClearBtn = document.getElementById('admin-clear-btn');
const adminTableWrapEl = document.getElementById('admin-table-wrap');
const adminProposalsListEl = document.getElementById('admin-proposals-list');
const townhallModalEl = document.getElementById('townhall-modal');
const closeTownhallBtn = document.getElementById('close-townhall-btn');
const townhallLockMsgEl = document.getElementById('townhall-lock-msg');
const townhallFormEl = document.getElementById('townhall-form');
const townhallTitleInputEl = document.getElementById('townhall-title-input');
const townhallDescInputEl = document.getElementById('townhall-desc-input');
const townhallSubmitBtn = document.getElementById('townhall-submit-btn');
const townhallFeedbackEl = document.getElementById('townhall-feedback');
const townhallTabOpenBtn = document.getElementById('townhall-tab-open');
const townhallTabApprovedBtn = document.getElementById('townhall-tab-approved');
const townhallTabRejectedBtn = document.getElementById('townhall-tab-rejected');
const thCountOpenEl = document.getElementById('th-count-open');
const thCountApprovedEl = document.getElementById('th-count-approved');
const thCountRejectedEl = document.getElementById('th-count-rejected');
const townhallListEl = document.getElementById('townhall-list');
const musicToggleEl = document.getElementById('music-toggle');
const seasonSelectEl = document.getElementById('season-select');
const holidayBannerEl = document.getElementById('holiday-banner');
const holidayBannerIconEl = document.getElementById('holiday-banner-icon');
const holidayBannerTitleEl = document.getElementById('holiday-banner-title');
const holidayBannerSubEl = document.getElementById('holiday-banner-sub');
const holidayBannerCloseBtn = document.getElementById('holiday-banner-close');
const tipBubbleEl = document.getElementById('tip-bubble');
const tipBubbleIconEl = document.getElementById('tip-bubble-icon');
const tipBubbleTitleEl = document.getElementById('tip-bubble-title');
const tipBubbleTextEl = document.getElementById('tip-bubble-text');
const tipBubbleActionBtn = document.getElementById('tip-bubble-action');
const tipBubbleCloseBtn = document.getElementById('tip-bubble-close');
const placeInfoBubbleEl = document.getElementById('place-info-bubble');
const placeInfoIconEl = document.getElementById('place-info-icon');
const placeInfoTitleEl = document.getElementById('place-info-title');
const placeInfoTagEl = document.getElementById('place-info-tag');
const placeInfoTextEl = document.getElementById('place-info-text');
const placeInfoActionBtn = document.getElementById('place-info-action');
const languageSelectEl = document.getElementById('language-select');
const serverSelectEl = document.getElementById('server-select');
const playerNameInputEl = document.getElementById('player-name-input');
const playerAgeSelectEl = document.getElementById('player-age-select');
const playerCountrySelectEl = document.getElementById('player-country-select');
const mpStatusTextEl = document.getElementById('mp-status-text');
const onlinePillBtn = document.getElementById('online-pill-btn');
const onlineCountEl = document.getElementById('online-count');
const friendsPillBtn = document.getElementById('friends-pill-btn');
const friendsOnlineCountEl = document.getElementById('friends-online-count');
const friendsModalEl = document.getElementById('friends-modal');
const friendsSubtitleEl = document.getElementById('friends-subtitle');
const closeFriendsBtn = document.getElementById('close-friends-btn');
const friendsListEl = document.getElementById('friends-list');
const friendsChatModeBtn = document.getElementById('friends-chat-mode-btn');
const friendsOpenPlayersBtn = document.getElementById('friends-open-players-btn');
const chatScopeSelectEl = document.getElementById('chat-scope-select');
const chatScopeBtn = document.getElementById('chat-scope-btn');
const playersModalEl = document.getElementById('players-modal');
const closePlayersBtn = document.getElementById('close-players-btn');
const playersListEl = document.getElementById('players-list');
const inviteAllBtn = document.getElementById('invite-all-btn');
const decorInviteBtn = document.getElementById('decor-invite-btn');
const visitBannerEl = document.getElementById('visit-banner');
const visitBannerTextEl = document.getElementById('visit-banner-text');
const visitHomeBtn = document.getElementById('visit-home-btn');
const inviteModalEl = document.getElementById('invite-modal');
const inviteTitleEl = document.getElementById('invite-title');
const inviteTextEl = document.getElementById('invite-text');
const inviteAcceptBtn = document.getElementById('invite-accept-btn');
const inviteDeclineBtn = document.getElementById('invite-decline-btn');
const friendReqModalEl = document.getElementById('friend-request-modal');
const friendReqTitleEl = document.getElementById('friend-request-title');
const friendReqTextEl = document.getElementById('friend-request-text');
const friendReqAcceptBtn = document.getElementById('friend-req-accept-btn');
const friendReqDeclineBtn = document.getElementById('friend-req-decline-btn');
const chatFeedEl = document.getElementById('chat-feed');
const sfxToggleEl = document.getElementById('sfx-toggle');
const volumeSliderEl = document.getElementById('volume-slider');
const volumeValueEl = document.getElementById('volume-value');
const chatBarEl = document.getElementById('chat-bar');
const chatInputEl = document.getElementById('chat-input');
const slideOverlayEl = document.getElementById('slide-overlay');
const slideStageEl = document.getElementById('slide-stage');
const slideComboEl = document.getElementById('slide-combo');
const slideTimerEl = document.getElementById('slide-timer');
const slideScoreEl = document.getElementById('slide-score');
const slideLeftBtn = document.getElementById('slide-left-btn');
const slideJumpBtn = document.getElementById('slide-jump-btn');
const slideDuckBtn = document.getElementById('slide-duck-btn');
const slideRightBtn = document.getElementById('slide-right-btn');
const confirmSlideModalEl = document.getElementById('confirm-slide-modal');
const confirmSlideTitleEl = document.getElementById('confirm-slide-title');
const confirmSlideSubEl = confirmSlideModalEl.querySelector('.market-subtitle');
const districtPickerEl = document.getElementById('district-picker');
const cancelSlideBtn = document.getElementById('cancel-slide-btn');
const confirmSlideBtn = document.getElementById('confirm-slide-btn');
const npcModalEl = document.getElementById('npc-modal');
const npcNameEl = document.getElementById('npc-name');
const npcRoleEl = document.getElementById('npc-role');
const npcTextEl = document.getElementById('npc-text');
const npcActionBtn = document.getElementById('npc-action-btn');
const closeNpcBtn = document.getElementById('close-npc-btn');
const petModalEl = document.getElementById('pet-modal');
const petModalIconEl = document.getElementById('pet-modal-icon');
const petModalTitleEl = document.getElementById('pet-modal-title');
const petModalTextEl = document.getElementById('pet-modal-text');
const petModalBonusEl = document.getElementById('pet-modal-bonus');
const petPrimaryBtn = document.getElementById('pet-primary-btn');
const petSecondaryBtn = document.getElementById('pet-secondary-btn');
const ferryModalEl = document.getElementById('ferry-modal');
const ferryIconEl = document.getElementById('ferry-icon');
const ferryTitleEl = document.getElementById('ferry-title');
const ferrySubEl = document.getElementById('ferry-sub');
const ferryInfoEl = document.getElementById('ferry-info');
const ferryCancelBtn = document.getElementById('ferry-cancel-btn');
const ferryConfirmBtn = document.getElementById('ferry-confirm-btn');
const ferryOverlayEl = document.getElementById('ferry-overlay');
const ferryOverlayTextEl = document.getElementById('ferry-overlay-text');
const confettiLayerEl = document.getElementById('confetti-layer');
const lootSummaryModalEl = document.getElementById('loot-summary-modal');
const lootSummaryIconEl = document.getElementById('loot-summary-icon');
const lootSummaryTitleEl = document.getElementById('loot-summary-title');
const lootSummaryDistrictEl = document.getElementById('loot-summary-district');
const lootSummaryBonusEl = document.getElementById('loot-summary-bonus');
const lootSummaryGridEl = document.getElementById('loot-summary-grid');
const lootSummaryNextEl = document.getElementById('loot-summary-next');
const lootSummaryCloseBtn = document.getElementById('loot-summary-close-btn');
const fishModalEl = document.getElementById('fish-modal');
const fishModalIconEl = document.getElementById('fish-modal-icon');
const fishModalTitleEl = document.getElementById('fish-modal-title');
const fishModalSubEl = document.getElementById('fish-modal-sub');
const fishModalRareEl = document.getElementById('fish-modal-rare');
const fishModalGridEl = document.getElementById('fish-modal-grid');
const fishModalCloseBtn = document.getElementById('fish-modal-close-btn');
const questNoticeModalEl = document.getElementById('quest-notice-modal');
const questNoticeIconEl = document.getElementById('quest-notice-icon');
const questNoticeTitleEl = document.getElementById('quest-notice-title');
const questNoticeTextEl = document.getElementById('quest-notice-text');
const questNoticeRewardEl = document.getElementById('quest-notice-reward');
const questNoticeBtn = document.getElementById('quest-notice-btn');
const slideSummaryModalEl = document.getElementById('slide-summary-modal');
const slideSummaryIconEl = document.getElementById('slide-summary-icon');
const slideSummaryTitleEl = document.getElementById('slide-summary-title');
const slideSummarySubEl = document.getElementById('slide-summary-sub');
const slideSummaryBonusEl = document.getElementById('slide-summary-bonus');
const slideSummaryGridEl = document.getElementById('slide-summary-grid');
const slideSummaryCloseBtn = document.getElementById('slide-summary-close-btn');
const casinoModalEl = document.getElementById('casino-modal');
const closeCasinoBtn = document.getElementById('close-casino-btn');
const casinoCoinsEl = document.getElementById('casino-coins');
const casinoHouseProfitEl = document.getElementById('casino-house-profit');
const casinoTabSlotsBtn = document.getElementById('casino-tab-slots');
const casinoTabCoinBtn = document.getElementById('casino-tab-coin');
const casinoBetsEl = document.getElementById('casino-bets');
const casinoSlotsViewEl = document.getElementById('casino-slots-view');
const casinoCoinViewEl = document.getElementById('casino-coin-view');
const slotReelEls = [
  document.getElementById('slot-reel-0'),
  document.getElementById('slot-reel-1'),
  document.getElementById('slot-reel-2'),
];
const casinoCoinFaceEl = document.getElementById('casino-coin-face');
const casinoPickHeadsBtn = document.getElementById('casino-pick-heads');
const casinoPickTailsBtn = document.getElementById('casino-pick-tails');
const casinoResultEl = document.getElementById('casino-result');
const casinoPlayBtn = document.getElementById('casino-play-btn');

// Kort vibrasjon på mobil (trygg no-op på PC/iOS uten støtte)
function haptic(pattern = 18) {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern);
    }
  } catch {
    // Ignorer hvis nettleseren blokkerer vibrasjon
  }
}

// Starter 3D-scenen, minikartet og lydmotoren (med Levende By-hendelser!)
let townNoteCtx = null;
function playTownNote(noteIdx = 0) {
  try {
    if (!townNoteCtx) townNoteCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (townNoteCtx.state === 'suspended') townNoteCtx.resume();
    const freqs = [523.25, 587.33, 659.25, 783.99, 880.0];
    const osc = townNoteCtx.createOscillator();
    const gain = townNoteCtx.createGain();
    osc.type = 'triangle';
    osc.frequency.value = freqs[noteIdx % freqs.length];
    gain.gain.setValueAtTime(0.14, townNoteCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, townNoteCtx.currentTime + 0.35);
    osc.connect(gain);
    gain.connect(townNoteCtx.destination);
    osc.start();
    osc.stop(townNoteCtx.currentTime + 0.36);
  } catch {
    // Lyd ikke tilgjengelig ennå
  }
}

const world = createWorld3D(worldContainer, {
  onSkyDropClaim: async () => {
    state.player.coins = (state.player.coins ?? 0) + 20;
    state.inventory.wood += 2;
    state.inventory.stone += 2;
    state.inventory.copper = (state.inventory.copper ?? 0) + 1;
    grantXp(15, true);
    audio.playSfx('chest');
    haptic([25, 25, 40]);
    launchConfetti();
    render();
    await upsertInventoryItem('wood', state.inventory.wood);
    await upsertInventoryItem('stone', state.inventory.stone);
    await upsertInventoryItem('copper', state.inventory.copper);
    await savePlayer(state.player);
    setStatus('🎈 Fallskjermkiste! +20 🪙, +2 tre, +2 stein, +1 kobber & +15 XP!');
  },
  onBounce: () => {
    audio.playSfx('jump');
    haptic(18);
    setStatus('🤸 Boing! Trampoline i byparken!');
  },
  onMusicPad: (noteIdx) => {
    playTownNote(noteIdx);
  },
  onChickenCaught: async (leftCount) => {
    if (leftCount > 0) {
      audio.playSfx('coin');
      setStatus(`🐔 Fanget en høne! ${leftCount} igjen på torget!`);
      return;
    }
    state.player.coins = (state.player.coins ?? 0) + 45;
    grantXp(30, true);
    audio.playSfx('upgrade');
    launchConfetti();
    render();
    await savePlayer(state.player);
    setStatus('🏆 Du fanget alle 3 hønene! +45 🪙 & +30 XP!');
  },
});
const minimap = createMinimap(minimapCanvas);
const audio = createAudioEngine();

// Start eventyrmusikken første gang spilleren trykker eller klikker
const unlockAudioOnce = () => {
  audio.unlock();
  window.removeEventListener('pointerdown', unlockAudioOnce);
  window.removeEventListener('keydown', unlockAudioOnce);
};
window.addEventListener('pointerdown', unlockAudioOnce);
window.addEventListener('keydown', unlockAudioOnce);

// Spilltilstand i minnet
let state = createInitialState();
let roundActive = false;
let timeLeft = ROUND_SECONDS;
let roundScore = 0;
let roundWood = 0;
let roundStone = 0;
let roundCopper = 0;
let roundCoins = 0;
let roundChests = 0;
let roundXp = 0;
let roundQuestItems = [];
let roundLeveledUp = false;
let lootSummaryOpen = false;
let fishModalOpen = false;
let questNoticeOpen = false;
let slideSummaryOpen = false;
let slideHits = 0;
let slideRemainingMeters = 115;
let fishPopupTimer = null;
let timerId = null;
let cooldownLeft = 0;
let cooldownTimerId = null;
let lastZoneId = 'home';
let isOnProperty = true;
let nearMarket = false;
let nearGearShop = false;
let nearCasino = false;
let nearArcade = false;
let nearTownHall = false;
let townhallOpen = false;
let townhallTab = 'open';
let proposalsCache = [];
let nearFishing = false;
let nearMainlandFerry = false;
let nearIslandFerry = false;
let onIsland = false;
let ferryActive = false;
let ferryOpen = false;
let ferrySide = 'mainland';
let nearPortal = null;
let nearSlidePortal = false;
let nearCannonPortal = false;
let nearGokartPortal = false;
let nearEscapePortal = false;
let nearJunglePortal = false;
let nearBomberPortal = false;
let nearNpc = null;
let marketOpen = false;
let gearShopOpen = false;
let mallView = 'hall'; // 'hall' | 'hardware' | 'clothes' | 'pets' | 'sport' | 'lt'
let casinoOpen = false;
let arcadeOpen = false;
let adminOpen = false;
let arcadeTab = 'memory';
let memoryDeck = [];
let memoryFlipped = [];
let memoryLock = false;
let memoryMoves = 0;
let memoryPairs = 0;
let reactionState = 'idle'; // 'idle' | 'wait' | 'go'
let reactionTimer = null;
let reactionStartAt = 0;
let starsActive = false;
let starsTimeLeft = 15;
let starsHits = 0;
let starsTimer = null;
let starsActiveIndex = -1;
let lastAdminRecordAt = 0;
let casinoTab = 'slots'; // 'slots' | 'coin'
let casinoBet = 10;
let casinoGuess = 'heads';
let casinoSpinning = false;
let npcOpen = false;
let currentNpc = null;
let selectedDistrictId = 'solenga';
let questsOpen = false;
let characterOpen = false;
let decorOpen = false;
let menuOpen = false;
let authOpen = false;
let authMode = 'login'; // 'login' | 'signup'
let authBusy = false;
let confirmSlideOpen = false;
let confirmExitLootOpen = false;
let petModalOpen = false;
let animalNameOpen = false;
let animalNameContext = null; // { animalId, icon, speciesLabel, isRequired, onDone }
let decorMovingId = null;
let petModalMode = 'unlock';
let petModalPet = null;
let pendingPetOfferId = null;
let pendingActivity = 'loot'; // 'loot' eller 'slide'
let chatOpen = false;
let playersModalOpen = false;
let friendsModalOpen = false;
let inviteModalOpen = false;
let pendingInvite = null;
let visitingPlot = null; // { fromPlayerId, fromName, cabinLevel, decor }
let chatHistory = [];
let activeRealm = null;
let remotePlayersList = [];
const sessionPlayerId = (() => {
  try {
    const existing = window.sessionStorage.getItem('lootcoin_mp_session_id');
    if (existing) return existing;
    const created = `p-${Math.random().toString(36).slice(2, 10)}`;
    window.sessionStorage.setItem('lootcoin_mp_session_id', created);
    return created;
  } catch {
    return `p-${Math.random().toString(36).slice(2, 10)}`;
  }
})();
const lootMapCtx = lootMapCanvasEl.getContext('2d');

// Holder styr på hvilke taster som holdes inne akkurat nå
const pressedKeys = new Set();

// Lazy-laster for 3D-minispillene så siden bare oppretter 1 WebGL-kontekst ved oppstart (mye raskere på mobil!)
function createLazyGame(factory, initMethods = ['start']) {
  let inst = null;
  const ensure = () => {
    if (!inst) inst = factory();
    return inst;
  };
  return new Proxy(
    {},
    {
      get(_t, prop) {
        if (initMethods.includes(String(prop))) {
          return (...args) => ensure()[prop](...args);
        }
        return (...args) => {
          if (!inst) {
            if (prop === 'getSnapshot' || prop === 'getProximity') return {};
            if (prop === 'getDiscoveredCluesCount') return 0;
            return false;
          }
          const fn = inst[prop];
          return typeof fn === 'function' ? fn.apply(inst, args) : fn;
        };
      },
    }
  );
}

// Starter 3D Loot-ekspedisjonen først når den åpnes!
const lootWorld = createLazyGame(() => createLootWorld3D(lootStageEl, {
  onPathCleared: () => {
    if (activeRealm !== 'loot') return;
    endLootExpedition(true);
  },
  onPetCollect: (ev) => {
    if (activeRealm !== 'loot' || !ev) return;
    handleLootPickup({ type: ev.type, combo: ev.combo, mult: ev.mult });
    const petLabel = ev.petName || (ev.petId === 'dog' ? 'Hunden' : 'Katten');
    const icon = ev.petId === 'dog' ? '🐕' : '🐈';
    setStatus(`${icon} ${petLabel} hentet loot for deg!`);
  },
  onEvent: async (ev) => {
    if (activeRealm !== 'loot' || !ev) return;
    if (ev.type === 'key_found') {
      state.player.coins = (state.player.coins ?? 0) + 10;
      roundCoins += 10;
      audio.playSfx('upgrade');
      render();
      setStatus('🔑 Gullnøkkel funnet (+10 🪙)! Lås opp det låste skattkammeret!');
    } else if (ev.type === 'vault_locked') {
      audio.playSfx('miss');
      setStatus('🔒 Finn gullnøkkelen først for å låse opp skattkammeret!');
    } else if (ev.type === 'goldrush_start') {
      audio.playSfx('upgrade');
      launchConfetti();
      setStatus('⭐ GULLRUSH i 15 sek! Fart-boost + 6 ekstra gullmynter på stien!');
    } else if (ev.type === 'golden_pig') {
      state.player.coins = (state.player.coins ?? 0) + 30;
      roundCoins += 30;
      roundXp += 20;
      if (grantXp(20)) roundLeveledUp = true;
      audio.playSfx('chest');
      haptic([25, 20, 35]);
      launchConfetti();
      render();
      await savePlayer(state.player);
      setStatus('🐷 Du fanget Gullgrisen! +30 🪙 & +20 XP!');
    } else if (ev.type === 'bounce') {
      audio.playSfx('jump');
      haptic(16);
    }
  },
}), ['start']);
// Starter eget innendørs 3D-kjøpesenter først når du går inn!
const mallWorld = createLazyGame(() => createMallWorld3D(mallStageEl), ['start']);
let nearMallStore = null;
let nearMallExit = false;
const revealedLootNodes = new Set();
const LOOT_REVEAL_RADIUS = 10.5;

function drawLootMap() {
  if (!lootMapCtx) return;
  const snap = lootWorld.getSnapshot();
  const lootComboEl = document.getElementById('loot-combo-pill');
  const lootKeyEl = document.getElementById('loot-key-pill');
  const lootRushEl = document.getElementById('loot-rush-pill');
  if (lootComboEl) {
    const cm = Number(snap.comboMult) || 1;
    lootComboEl.hidden = cm <= 1;
    if (cm > 1) lootComboEl.textContent = `🔥 x${cm}`;
  }
  if (lootKeyEl) lootKeyEl.hidden = !snap.hasKey;
  if (lootRushEl) {
    const gr = Number(snap.goldRushSec) || 0;
    lootRushEl.hidden = gr <= 0;
    if (gr > 0) lootRushEl.textContent = `⭐ ${gr}s`;
  }
  const nodes = snap.nodes || [];
  const cw = lootMapCanvasEl.width;
  const ch = lootMapCanvasEl.height;

  // Avslør stien rundt deg etter hvert som du utforsker (Fog of War)
  for (let i = 0; i < nodes.length; i += 1) {
    const n = nodes[i];
    if (Math.hypot(snap.playerX - n.x, snap.playerZ - n.z) <= LOOT_REVEAL_RADIUS + n.r * 0.4) {
      revealedLootNodes.add(i);
    }
  }

  lootMapCtx.clearRect(0, 0, cw, ch);
  lootMapCtx.fillStyle = '#76b576';
  lootMapCtx.fillRect(0, 0, cw, ch);

  // Zoomet kart som følger spilleren gjennom den svære skogen!
  const viewRadiusX = 30;
  const viewRadiusZ = 25;
  const toX = (x) => ((x - snap.playerX + viewRadiusX) / (viewRadiusX * 2)) * cw;
  const toY = (z) => ((z - snap.playerZ + viewRadiusZ) / (viewRadiusZ * 2)) * ch;
  const sr = (r) => (r / (viewRadiusX * 2)) * cw;

  // Tegn bare de delene av de tilfeldige stiene du faktisk har oppdaget
  for (const idx of revealedLootNodes) {
    const n = nodes[idx];
    if (!n) continue;
    lootMapCtx.fillStyle =
      n.theme === 'forest'
        ? '#b4e686'
        : n.theme === 'crystal'
          ? '#a6e1ee'
          : n.theme === 'mine'
            ? '#ebd0a2'
            : '#f5e2b5';
    lootMapCtx.beginPath();
    lootMapCtx.arc(toX(n.x), toY(n.z), sr(n.r), 0, Math.PI * 2);
    lootMapCtx.fill();
  }

  // Lys solring rundt spilleren
  lootMapCtx.fillStyle = 'rgba(255, 249, 196, 0.34)';
  lootMapCtx.beginPath();
  lootMapCtx.arc(toX(snap.playerX), toY(snap.playerZ), sr(LOOT_REVEAL_RADIUS), 0, Math.PI * 2);
  lootMapCtx.fill();

  // Vis vanlige skatter som er oppdaget i tåken
  const questItemsOnMap = [];
  for (const item of snap.items) {
    if (QUEST_ITEMS[item.type]) {
      questItemsOnMap.push(item);
      continue;
    }

    const nearNow =
      Math.hypot(snap.playerX - item.x, snap.playerZ - item.z) <= LOOT_REVEAL_RADIUS;
    let inRevealed = nearNow;
    if (!inRevealed) {
      for (const idx of revealedLootNodes) {
        const n = nodes[idx];
        if (n && Math.hypot(item.x - n.x, item.z - n.z) <= n.r + 1.2) {
          inRevealed = true;
          break;
        }
      }
    }
    if (!inRevealed) continue;

    lootMapCtx.fillStyle =
      item.type === 'chest'
        ? '#ffd54f'
        : item.type === 'copper'
          ? '#ff9447'
          : item.type === 'coin'
            ? '#ffe45e'
            : item.type === 'wood'
              ? '#c98a4b'
              : '#8be2ff';
    lootMapCtx.beginPath();
    lootMapCtx.arc(toX(item.x), toY(item.z), item.type === 'chest' ? 4.8 : 3.4, 0, Math.PI * 2);
    lootMapCtx.fill();
  }

  // Oppdragsgjenstander vises ALLTID tydelig gjennom tåken med pulserende ring eller pil på kanten!
  const pulse = 0.5 + 0.5 * Math.sin(performance.now() * 0.007);
  const cx = cw / 2;
  const cy = ch / 2;
  const edgePad = 16;

  for (const item of questItemsOnMap) {
    const qMeta = QUEST_ITEMS[item.type];
    const ix = toX(item.x);
    const iy = toY(item.z);
    const inside =
      ix >= edgePad && ix <= cw - edgePad && iy >= edgePad && iy <= ch - edgePad;

    if (inside) {
      // Pulserende målring rett på kartet
      lootMapCtx.fillStyle = `rgba(255, 94, 229, ${0.24 + pulse * 0.28})`;
      lootMapCtx.beginPath();
      lootMapCtx.arc(ix, iy, 12 + pulse * 7, 0, Math.PI * 2);
      lootMapCtx.fill();

      lootMapCtx.strokeStyle = '#ffe066';
      lootMapCtx.lineWidth = 2.5;
      lootMapCtx.beginPath();
      lootMapCtx.arc(ix, iy, 8 + pulse * 2.5, 0, Math.PI * 2);
      lootMapCtx.stroke();

      lootMapCtx.fillStyle = '#ff5ee5';
      lootMapCtx.strokeStyle = '#ffffff';
      lootMapCtx.lineWidth = 2;
      lootMapCtx.beginPath();
      lootMapCtx.arc(ix, iy, 6.2, 0, Math.PI * 2);
      lootMapCtx.fill();
      lootMapCtx.stroke();

      if (qMeta?.icon) {
        lootMapCtx.font = '14px system-ui, sans-serif';
        lootMapCtx.textAlign = 'center';
        lootMapCtx.textBaseline = 'middle';
        lootMapCtx.fillText(qMeta.icon, ix, iy - 16);
      }
    } else {
      // Utenfor kartkanten: tegn pulserende retningspil langs kanten som peker mot målet!
      const angle = Math.atan2(iy - cy, ix - cx);
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      const halfW = cx - edgePad;
      const halfH = cy - edgePad;
      const scale = Math.min(
        cos !== 0 ? Math.abs(halfW / cos) : Infinity,
        sin !== 0 ? Math.abs(halfH / sin) : Infinity
      );
      const ax = cx + cos * scale;
      const ay = cy + sin * scale;

      lootMapCtx.save();
      lootMapCtx.translate(ax, ay);
      lootMapCtx.rotate(angle);
      lootMapCtx.fillStyle = '#ff5ee5';
      lootMapCtx.strokeStyle = '#ffe066';
      lootMapCtx.lineWidth = 2.2;
      const tip = 10 + pulse * 3;
      lootMapCtx.beginPath();
      lootMapCtx.moveTo(tip, 0);
      lootMapCtx.lineTo(-7, -7);
      lootMapCtx.lineTo(-4, 0);
      lootMapCtx.lineTo(-7, 7);
      lootMapCtx.closePath();
      lootMapCtx.fill();
      lootMapCtx.stroke();
      lootMapCtx.restore();

      if (qMeta?.icon) {
        const iconX = ax - cos * 18;
        const iconY = ay - sin * 18;
        lootMapCtx.font = '13px system-ui, sans-serif';
        lootMapCtx.textAlign = 'center';
        lootMapCtx.textBaseline = 'middle';
        lootMapCtx.fillText(qMeta.icon, iconX, iconY);
      }
    }
  }

  // Spilleren i midten av kartet
  lootMapCtx.fillStyle = '#2563eb';
  lootMapCtx.strokeStyle = '#ffffff';
  lootMapCtx.lineWidth = 2.5;
  lootMapCtx.beginPath();
  lootMapCtx.arc(toX(snap.playerX), toY(snap.playerZ), 5.5, 0, Math.PI * 2);
  lootMapCtx.fill();
  lootMapCtx.stroke();
}

function getNpcQuestMap() {
  if (!state.player.npcQuests || typeof state.player.npcQuests !== 'object') {
    state.player.npcQuests = {};
  }
  return state.player.npcQuests;
}

function getQuestItemBag() {
  if (!state.player.questItems || typeof state.player.questItems !== 'object') {
    state.player.questItems = {};
  }
  return state.player.questItems;
}

function getActiveQuestItemIds() {
  const npcMap = getNpcQuestMap();
  const bag = getQuestItemBag();
  return TOWN_NPCS.filter(
    (npc) => npcMap[npc.id] === 'active' && (bag[npc.questItemId] ?? 0) < npc.targetCount
  ).map((npc) => npc.questItemId);
}

function getNpcStatusMap() {
  const npcMap = getNpcQuestMap();
  const bag = getQuestItemBag();
  const statusMap = {};
  for (const npc of TOWN_NPCS) {
    const hasItem = (bag[npc.questItemId] ?? 0) >= npc.targetCount;
    if (npcMap[npc.id] === 'active' && hasItem) {
      statusMap[npc.id] = 'ready';
    } else if (npcMap[npc.id] === 'active') {
      statusMap[npc.id] = 'active';
    } else {
      statusMap[npc.id] = 'available';
    }
  }
  return statusMap;
}

function getActiveNpcObjective() {
  const statusMap = getNpcStatusMap();
  const readyNpc = TOWN_NPCS.find((npc) => statusMap[npc.id] === 'ready');
  if (readyNpc) {
    const item = QUEST_ITEMS[readyNpc.questItemId];
    return {
      kind: 'ready',
      npc: readyNpc,
      item,
      district: getDistrictById(readyNpc.districtId),
      text: t('objDeliver', { icon: item.icon, npc: readyNpc.name }),
    };
  }
  const activeNpc = TOWN_NPCS.find((npc) => statusMap[npc.id] === 'active');
  if (activeNpc) {
    const item = QUEST_ITEMS[activeNpc.questItemId];
    const district = getDistrictById(activeNpc.districtId);
    return {
      kind: 'active',
      npc: activeNpc,
      item,
      district,
      text: t('objFind', { icon: item.icon, item: t(`item_${item.id}`), district: t(`district_${district.id}`) }),
    };
  }
  return null;
}

function openQuestNotice({ icon, title, text, reward, isComplete = false }) {
  if (activeRealm) return;
  questNoticeIconEl.textContent = icon;
  questNoticeIconEl.classList.toggle('is-complete', isComplete);
  questNoticeTitleEl.textContent = title;
  questNoticeTextEl.textContent = text;
  questNoticeRewardEl.textContent = reward;
  questNoticeBtn.textContent = document.body.classList.contains('is-mobile')
    ? isComplete ? 'Hurra!' : 'Den er grei!'
    : isComplete ? 'Hurra! (Enter)' : 'Den er grei! (Enter)';

  questNoticeOpen = true;
  pressedKeys.clear();
  updateMovement();
  questNoticeModalEl.hidden = false;
  focusFirstInModal(questNoticeModalEl, questNoticeBtn);
}

function closeQuestNotice() {
  if (!questNoticeOpen) return;
  questNoticeOpen = false;
  questNoticeModalEl.hidden = true;
  maybeShowPendingPetOffer();
}

function syncQuestArrow() {
  if (typeof world.setQuestTarget !== 'function') return;
  const activeObj = getActiveNpcObjective();
  if (!activeObj) {
    world.setQuestTarget(null);
    return;
  }
  if (activeObj.kind === 'ready') {
    world.setQuestTarget({
      x: activeObj.npc.x,
      z: activeObj.npc.z,
      color: 0x22c55e,
      kind: 'npc',
    });
  } else {
    const portal = getPortalByDistrict(activeObj.district.id);
    world.setQuestTarget({
      x: portal.x,
      z: portal.z,
      color: 0xff5ee5,
      kind: 'portal',
    });
  }
}

function syncNpcMarkers() {
  world.setNpcStatuses(getNpcStatusMap());
  syncQuestArrow();
}

function renderDistrictPicker() {
  districtPickerEl.innerHTML = '';
  const activeItems = getActiveQuestItemIds();

  for (const district of LOOT_DISTRICTS) {
    const hasQuestHere = activeItems.includes(district.questItemId);
    const classes = ['choice-btn'];
    if (district.id === selectedDistrictId) classes.push('is-active');
    if (hasQuestHere) classes.push('is-quest-target');
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = classes.join(' ');
    btn.textContent = hasQuestHere
      ? `${district.icon} ${district.name} · Oppdrag!`
      : `${district.icon} ${district.name}`;
    btn.title = district.description;
    btn.addEventListener('click', () => {
      selectedDistrictId = district.id;
      confirmSlideSubEl.textContent = district.description;
      renderDistrictPicker();
    });
    districtPickerEl.appendChild(btn);
  }
}

function openNpcModal(npcDef) {
  if (!npcDef || activeRealm) return;
  if (menuOpen) closeMenuModal();
  if (questsOpen) closeQuestsModal();
  if (characterOpen) closeCharacterModal();
  if (decorOpen) closeDecorModal();
  if (marketOpen) closeMarket();
  if (gearShopOpen) closeGearShop();
  if (chatOpen) closeChat();

  currentNpc = npcDef;
  npcOpen = true;
  pressedKeys.clear();
  updateMovement();

  const npcMap = getNpcQuestMap();
  const bag = getQuestItemBag();
  const status = npcMap[npcDef.id] || 'available';
  const hasItem = (bag[npcDef.questItemId] ?? 0) >= npcDef.targetCount;
  const district = getDistrictById(npcDef.districtId);

  npcNameEl.textContent = `${npcDef.icon} ${npcDef.name}`;
  npcRoleEl.textContent = `${npcDef.role} · +${npcDef.rewardCoins} mynter, +${npcDef.rewardXp} XP`;

  if (status === 'active' && hasItem) {
    npcTextEl.textContent = npcDef.readyText;
    npcActionBtn.textContent = t('npcDeliverBtn', {
      icon: QUEST_ITEMS[npcDef.questItemId].icon,
      name: t(`item_${npcDef.questItemId}`),
    });
    npcActionBtn.disabled = false;
  } else if (status === 'active') {
    const portal = getPortalByDistrict(npcDef.districtId);
    npcTextEl.textContent = npcDef.waitingText;
    npcActionBtn.textContent = t('npcShowPortalBtn', {
      icon: portal.icon,
      name: t(`district_${portal.districtId}`),
    });
    npcActionBtn.disabled = false;
  } else {
    npcTextEl.textContent = npcDef.introText;
    npcActionBtn.textContent = t('npcAcceptBtn');
    npcActionBtn.disabled = false;
  }

  npcModalEl.hidden = false;
  audio.playSfx('click');
  focusFirstInModal(npcModalEl, npcActionBtn);
}

function closeNpcModal() {
  npcOpen = false;
  currentNpc = null;
  npcModalEl.hidden = true;
}

async function handleNpcAction() {
  if (!currentNpc) return;
  const npcDef = currentNpc;
  const npcMap = getNpcQuestMap();
  const bag = getQuestItemBag();
  const status = npcMap[npcDef.id] || 'available';
  const hasItem = (bag[npcDef.questItemId] ?? 0) >= npcDef.targetCount;

  if (status === 'active' && hasItem) {
    bag[npcDef.questItemId] = Math.max(0, (bag[npcDef.questItemId] ?? 0) - npcDef.targetCount);
    npcMap[npcDef.id] = 'available';
    state.player.coins = (state.player.coins ?? 0) + npcDef.rewardCoins;
    const leveledUp = grantXp(npcDef.rewardXp, true);
    world.celebrateLoot(true);
    launchConfetti();
    audio.playSfx('upgrade');
    setTimeout(() => audio.playSfx('chest'), 240);
    setStatus(`${npcDef.name}: ${npcDef.thanksText} (+${npcDef.rewardCoins} mynter, +${npcDef.rewardXp} XP)`);
    syncNpcMarkers();
    render();
    closeNpcModal();
    const extraLevel = leveledUp ? ` · 🎉 Nivå ${state.player.level}!` : '';
    openQuestNotice({
      icon: '🏆',
      title: `Oppdrag fullført!`,
      text: `${npcDef.icon} ${npcDef.name}: «${npcDef.thanksText}»`,
      reward: `+${npcDef.rewardCoins} mynter · +${npcDef.rewardXp} XP${extraLevel}`,
      isComplete: true,
    });
    await savePlayer(state.player);
    return;
  }

  if (status === 'active') {
    const portal = getPortalByDistrict(npcDef.districtId);
    selectedDistrictId = npcDef.districtId;
    syncQuestArrow();
    closeNpcModal();
    setStatus(`Følg pilen til ${portal.icon} ${portal.name} (merket med P på kartet)!`);
    return;
  }

  npcMap[npcDef.id] = 'active';
  selectedDistrictId = npcDef.districtId;
  const targetPortal = getPortalByDistrict(npcDef.districtId);
  const qItem = QUEST_ITEMS[npcDef.questItemId];
  world.celebrateLoot(false);
  audio.playSfx('upgrade');
  setStatus(
    `Nytt oppdrag fra ${npcDef.name}! Følg pilen til ${targetPortal.icon} ${targetPortal.name} for å finne ${qItem.icon} ${qItem.name}.`
  );
  syncNpcMarkers();
  closeNpcModal();
  openQuestNotice({
    icon: '📜',
    title: `Nytt oppdrag fra ${npcDef.name}!`,
    text: `Følg den lysende pilen til ${targetPortal.icon} ${targetPortal.name}. Oppdraget kan bare gjøres i denne portalen – finn ${qItem.icon} ${t(`item_${qItem.id}`)} der!`,
    reward: `Belønning: +${npcDef.rewardCoins} mynter · +${npcDef.rewardXp} XP`,
    isComplete: false,
  });
  await savePlayer(state.player);
}

async function handleLootPickup(result) {
  if (!result) return;
  const type = result.type;

  // Sjelden oppdragsgjenstand som skal leveres til en person i byen!
  if (QUEST_ITEMS[type]) {
    const bag = getQuestItemBag();
    bag[type] = (bag[type] ?? 0) + 1;
    roundScore += 5;
    roundQuestItems.push(type);
    if (grantXp(22)) roundLeveledUp = true;
    roundXp += 22;
    audio.playSfx('chest');
    const owner = TOWN_NPCS.find((n) => n.questItemId === type);
    const ownerName = owner ? `${owner.name} (${owner.role})` : 'byen';
    setStatus(`Du fant ${QUEST_ITEMS[type].icon} ${QUEST_ITEMS[type].name}! Lever den til ${ownerName}!`);
    syncNpcMarkers();
    render();
    await savePlayer(state.player);
    return;
  }

  if (type === 'chest') {
    state.inventory.wood += 3;
    state.inventory.stone += 3;
    state.inventory.copper = (state.inventory.copper ?? 0) + 2;
    state.player.coins = (state.player.coins ?? 0) + 15;
    roundWood += 3;
    roundStone += 3;
    roundCopper += 2;
    roundCoins += 15;
    roundChests += 1;
    roundScore += 5;
    if (grantXp(20)) roundLeveledUp = true;
    roundXp += 20;
    trackQuestEvent('wood', 3);
    trackQuestEvent('chest', 1);
    audio.playSfx('chest');
    setStatus('Skattekiste! +3 tre, +3 stein, +2 kobber og +15 mynter!');
    render();
    await upsertInventoryItem('wood', state.inventory.wood);
    await upsertInventoryItem('stone', state.inventory.stone);
    await upsertInventoryItem('copper', state.inventory.copper);
    await savePlayer(state.player);
    return;
  }

  if (type === 'golden_key') {
    return; // Håndteres i onEvent('key_found')
  }

  if (type === 'goldrush_star') {
    return; // Håndteres i onEvent('goldrush_start')
  }

  if (type === 'vault_chest' || type === 'diamond_chest') {
    const isDiamond = type === 'diamond_chest';
    const w = isDiamond ? 5 : 4;
    const s = isDiamond ? 5 : 4;
    const c = isDiamond ? 4 : 3;
    const m = isDiamond ? 60 : 45;
    const x = isDiamond ? 45 : 35;
    state.inventory.wood += w;
    state.inventory.stone += s;
    state.inventory.copper = (state.inventory.copper ?? 0) + c;
    state.player.coins = (state.player.coins ?? 0) + m;
    roundWood += w;
    roundStone += s;
    roundCopper += c;
    roundCoins += m;
    roundChests += 1;
    roundScore += 10;
    if (grantXp(x)) roundLeveledUp = true;
    roundXp += x;
    trackQuestEvent('wood', w);
    trackQuestEvent('chest', 1);
    audio.playSfx('chest');
    launchConfetti();
    setStatus(isDiamond
      ? `💎 DIAMANTKISTE! +${w} tre, +${s} stein, +${c} kobber, +${m} 🪙 & +${x} XP!`
      : `🔓 SKATTKAMMER ÅPNET! +${w} tre, +${s} stein, +${c} kobber, +${m} 🪙 & +${x} XP!`);
    render();
    await upsertInventoryItem('wood', state.inventory.wood);
    await upsertInventoryItem('stone', state.inventory.stone);
    await upsertInventoryItem('copper', state.inventory.copper);
    await savePlayer(state.player);
    return;
  }

  if (type === 'coin') {
    const mult = Math.max(1, Number(result.mult) || 1);
    const baseCoin = selectedDistrictId === 'skatteoya' ? 9 : 6;
    const coinGain = baseCoin * mult;
    state.player.coins = (state.player.coins ?? 0) + coinGain;
    roundCoins += coinGain;
    roundScore += 1;
    if (grantXp(4)) roundLeveledUp = true;
    roundXp += 4;
    audio.playSfx('coin');
    const cTag = mult > 1 ? ` 🔥 COMBO x${mult}!` : '';
    setStatus(selectedDistrictId === 'skatteoya' ? `+${coinGain} mynter! (🌴 Øy-bonus!)${cTag}` : `+${coinGain} mynter!${cTag}`);
    render();
    await savePlayer(state.player);
    return;
  }

  // Ekspedisjonen gir DOBBEL fangst av mineraler og tre sammenlignet med vannsklien!
  const petBonus = getActivePetBonus();
  const extraFromPet =
    petBonus.active && Math.random() < petBonus.bonusFindChance ? 1 : 0;
  const gain = 2 + extraFromPet;

  state.inventory[type] = (state.inventory[type] ?? 0) + gain;
  roundScore += gain;
  const petTag = extraFromPet > 0 ? ' (kjæledyr-bonus!)' : '';
  if (type === 'wood') {
    roundWood += gain;
    trackQuestEvent('wood', gain);
    if (grantXp(4)) roundLeveledUp = true;
    roundXp += 4;
    setStatus(`+${gain} tre!${petTag}`);
  } else if (type === 'copper') {
    roundCopper += gain;
    if (grantXp(8)) roundLeveledUp = true;
    roundXp += 8;
    setStatus(`+${gain} kobber!${petTag}`);
  } else {
    roundStone += gain;
    if (grantXp(4)) roundLeveledUp = true;
    roundXp += 4;
    setStatus(`+${gain} stein!${petTag}`);
  }

  audio.playSfx('collect');
  render();
  await upsertInventoryItem(type, state.inventory[type]);
}

function startLootExpedition() {
  if (roundActive) return;

  // Streng lås: du kan BARE spille den loot-mappen hvis fysiske portal du står ved!
  if (!nearPortal) {
    const activeObj = getActiveNpcObjective();
    if (activeObj && activeObj.kind === 'active') {
      const qp = getPortalByDistrict(activeObj.district.id);
      setStatus(t('portalQuestHint', { icon: qp.icon, name: qp.name }));
    } else {
      setStatus(t('portalGoHint'));
    }
    return;
  }
  if (nearPortal.zoneId === 'island' && !hasIslandPass()) {
    setStatus(`Du trenger Ferje-pass til Gulløya (Nivå ${ISLAND_UNLOCK.requiredLevel} + ${ISLAND_UNLOCK.passPriceCoins} mynter)!`);
    return;
  }
  selectedDistrictId = nearPortal.districtId;

  if (cooldownLeft > 0) {
    setStatus(`Liten pause – neste runde er klar om ${cooldownLeft} sek.`);
    return;
  }

  audio.unlock();
  if (menuOpen) closeMenuModal();
  if (questsOpen) closeQuestsModal();
  if (characterOpen) closeCharacterModal();
  if (marketOpen) closeMarket();
  if (chatOpen) closeChat();
  fishing.cancel();

  pressedKeys.clear();
  updateMovement();
  lootWorld.setMovement(0, 0);

  roundActive = true;
  activeRealm = 'loot';
  timeLeft = LOOT_SECONDS;
  roundScore = 0;
  roundWood = 0;
  roundStone = 0;
  roundCopper = 0;
  roundCoins = 0;
  roundChests = 0;
  roundXp = 0;
  roundQuestItems = [];
  roundLeveledUp = false;

  lootOverlayEl.hidden = false;
  revealedLootNodes.clear();
  audio.setMusicMode('action');
  const equipped = getEquipped();
  const activePet = getCurrentActivePet();
  const petBonus = getActivePetBonus();
  lootWorld.start({
    appearance: state.player.appearance,
    equipped,
    speedMultiplier: getEquippedSpeedMultiplier(equipped.feet),
    activePet: activePet ? activePet.id : 'none',
    petName: activePet ? getAnimalName(activePet.id) || t(`pet_${activePet.id}`) : '',
    pickupBoost: petBonus.pickupBoost,
    sniffRange: petBonus.sniffRange,
    autoLoot: petBonus.autoLoot,
    districtId: selectedDistrictId,
    activeQuestItems: getActiveQuestItemIds(),
  });

  setStatus('Utforsk stiene! ← ↑ → ↓ for å gå, Space eller klikk for å loote!');
  render();

  timerId = setInterval(() => {
    timeLeft -= 1;
    render();
    if (timeLeft <= 0) {
      endLootExpedition();
    }
  }, 1000);
}

async function endLootExpedition(clearedAll = false) {
  if (!roundActive || activeRealm !== 'loot') return;
  roundActive = false;
  activeRealm = null;
  clearInterval(timerId);
  timerId = null;

  if (confirmExitLootOpen) {
    closeExitLootConfirm();
  }
  lootWorld.stop();
  lootOverlayEl.hidden = true;
  audio.setMusicMode('adventure');

  state.player.nextMinigameAt = Date.now() + COOLDOWN_SECONDS * 1000;
  startCooldown(COOLDOWN_SECONDS);

  if (clearedAll) {
    state.player.coins = (state.player.coins ?? 0) + 10;
    roundCoins += 10;
    if (grantXp(35, true)) roundLeveledUp = true;
    roundXp += 35;
  } else {
    if (grantXp(20, true)) roundLeveledUp = true;
    roundXp += 20;
  }

  const parts = [];
  if (roundWood > 0) parts.push(`${roundWood} tre`);
  if (roundStone > 0) parts.push(`${roundStone} stein`);
  if (roundCopper > 0) parts.push(`${roundCopper} kobber`);
  if (roundCoins > 0) parts.push(`${roundCoins} mynter`);
  const summary = parts.length > 0 ? parts.join(', ') : 'ingen ting denne gangen';

  // Senk metthet litt for kjæledyret etter fullført loot-tur (aldri mens spillet er lukket)
  const activePet = getCurrentActivePet();
  if (activePet) {
    state.player.petHunger = Math.max(0, getPetHunger() - PET_HUNGER_DRAIN_PER_RUN);
  }

  if (clearedAll) {
    setStatus(t('msgLootCleared', { summary }));
  } else {
    setStatus(t('msgLootBack', { summary, sec: COOLDOWN_SECONDS }));
  }
  render();

  await savePlayer(state.player);
  await recordMinigameScore('loot_expedition_3d', roundScore, LOOT_SECONDS * 1000);

  openLootSummaryModal({ clearedAll });
}

function openLootSummaryModal({ clearedAll }) {
  const district = getDistrictById(selectedDistrictId);
  const gotAny =
    roundWood > 0 ||
    roundStone > 0 ||
    roundCopper > 0 ||
    roundCoins > 0 ||
    roundQuestItems.length > 0;

  lootSummaryIconEl.textContent = clearedAll
    ? '🏆'
    : roundQuestItems.length > 0 || roundChests > 0
      ? '✨'
      : '🎒';
  lootSummaryTitleEl.textContent = clearedAll
    ? t('lootSumAllCleared')
    : gotAny
      ? t('lootSumGreat')
      : t('lootSumBack');
  lootSummaryDistrictEl.textContent = `${district.icon} ${t(`district_${district.id}`)}`;

  if (clearedAll) {
    lootSummaryBonusEl.hidden = false;
    lootSummaryBonusEl.textContent = t('lootSumBonusCleared');
  } else if (roundXp > 0) {
    lootSummaryBonusEl.hidden = false;
    lootSummaryBonusEl.textContent = t('lootSumBonusRun');
  } else {
    lootSummaryBonusEl.hidden = true;
  }

  // Bygg animerte fangst-kort som spretter fram ett etter ett
  lootSummaryGridEl.innerHTML = '';
  const chips = [];
  for (const qId of roundQuestItems) {
    const q = QUEST_ITEMS[qId];
    if (q) chips.push({ icon: q.icon, value: t('lootSumFoundWord'), label: t(`item_${q.id}`), style: 'is-quest' });
  }
  if (roundChests > 0) {
    chips.push({ icon: '📦', value: `+${roundChests}`, label: roundChests === 1 ? t('lootSumChestOne') : t('lootSumChestMany'), style: 'is-rare' });
  }
  if (roundCoins > 0) chips.push({ icon: '🪙', value: `+${roundCoins}`, label: t('coins'), style: 'is-rare' });
  if (roundCopper > 0) chips.push({ icon: '🔶', value: `+${roundCopper}`, label: t('copper'), style: 'is-rare' });
  if (roundWood > 0) chips.push({ icon: '🪵', value: `+${roundWood}`, label: t('wood'), style: '' });
  if (roundStone > 0) chips.push({ icon: '🪨', value: `+${roundStone}`, label: t('stone'), style: '' });
  if (roundXp > 0) chips.push({ icon: '⭐', value: `+${roundXp}`, label: t('lootSumXpTotal'), style: 'is-rare' });

  chips.forEach((chip, idx) => {
    const el = document.createElement('div');
    el.className = chip.style ? `loot-chip ${chip.style}` : 'loot-chip';
    el.style.animationDelay = `${idx * 65}ms`;
    el.innerHTML = `<span class="loot-chip-icon">${chip.icon}</span><strong class="loot-chip-value">${chip.value}</strong><span class="loot-chip-label">${chip.label}</span>`;
    lootSummaryGridEl.appendChild(el);
  });

  // Vis tydelig neste høydepunkt (oppdragslevering eller nivå opp)
  const readyNpc = TOWN_NPCS.find(
    (npc) => getNpcQuestMap()[npc.id] === 'active' && (getQuestItemBag()[npc.questItemId] ?? 0) >= npc.targetCount
  );
  if (readyNpc && roundQuestItems.includes(readyNpc.questItemId)) {
    const q = QUEST_ITEMS[readyNpc.questItemId];
    lootSummaryNextEl.hidden = false;
    lootSummaryNextEl.textContent = t('lootSumDeliver', {
      item: `${q.icon} ${t(`item_${q.id}`)}`,
      npc: readyNpc.name,
      role: readyNpc.role,
    });
  } else if (roundLeveledUp) {
    const title = getTranslatedPlayerTitle(state.player.level ?? 1);
    lootSummaryNextEl.hidden = false;
    lootSummaryNextEl.textContent = t('lootSumLevelUp', { title, level: state.player.level });
  } else {
    lootSummaryNextEl.hidden = true;
  }

  // Feiring i 3D-verdenen, konfetti og glad lyd!
  world.celebrateLoot(clearedAll);
  if (clearedAll || roundQuestItems.length > 0 || roundChests > 0) {
    launchConfetti();
  }
  if (clearedAll) {
    audio.playSfx('upgrade');
    setTimeout(() => audio.playSfx('chest'), 240);
  } else if (gotAny) {
    audio.playSfx('chest');
    setTimeout(() => audio.playSfx('coin'), 200);
  }

  const mobileNow = document.body.classList.contains('is-mobile');
  if (lootSummaryCloseBtn) {
    lootSummaryCloseBtn.textContent = mobileNow ? t('lootSumAwesome') : t('lootSumAwesomeEnter');
  }
  lootSummaryOpen = true;
  pressedKeys.clear();
  updateMovement();
  lootSummaryModalEl.hidden = false;
  focusFirstInModal(lootSummaryModalEl, lootSummaryCloseBtn);
}

function closeLootSummaryModal() {
  if (!lootSummaryOpen) return;
  lootSummaryOpen = false;
  lootSummaryModalEl.hidden = true;
  maybeShowPendingPetOffer();
}

// Starter 3D-vannsklie-minigamet først når det åpnes!
const slideGame = createLazyGame(() => createSlide3D(slideStageEl, {
  onCollect: async (type, multiplier) => {
    const gain = multiplier || 1;
    roundScore += gain;
    slideComboEl.textContent = `${gain}×`;

    if (type === 'coin') {
      roundCoins += gain;
      state.player.coins = (state.player.coins ?? 0) + gain;
      audio.playSfx('coin');
      render();
      await savePlayer(state.player);
      return;
    }

    state.inventory[type] = (state.inventory[type] ?? 0) + gain;
    if (type === 'wood') {
      roundWood += gain;
      trackQuestEvent('wood', gain);
    } else if (type === 'copper') {
      roundCopper += gain;
    } else {
      roundStone += gain;
    }

    audio.playSfx('collect');
    render();
    await upsertInventoryItem(type, state.inventory[type]);
  },
  onSplash: () => {
    slideHits += 1;
    roundScore = Math.max(0, roundScore - 2);
    slideComboEl.textContent = '-2!';
    slideComboEl.style.background = '#e03e36';
    audio.playSfx('splash');
    render();
    setTimeout(() => {
      if (slideComboEl.textContent === '-2!') {
        slideComboEl.textContent = '1×';
        slideComboEl.style.background = '';
      }
    }, 650);
  },
  onProgress: (metersLeft) => {
    slideRemainingMeters = metersLeft;
    slideTimerEl.textContent = String(metersLeft);
  },
  onFinish: (stats) => {
    endMinigame(stats);
  },
  onBoost: () => {
    audio.playSfx('upgrade');
  },
  onJump: () => audio.playSfx('jump'),
  onDuck: () => audio.playSfx('duck'),
}), ['start']);

// Avslappende fisking i dammen i Byparken
const fishing = createFishingController({
  onStateChange: (mode) => {
    world.setFishingVisual(mode);
  },
  onCast: () => {
    audio.playSfx('splash');
    setStatus('Snøret er ute... Følg med på vannringene og duppen!');
  },
  onNibble: () => {
    world.triggerFishingRipple(false);
    audio.playSfx('click');
    setStatus(t('msgFishNibble'));
  },
  onBite: () => {
    audio.playSfx('coin');
    setStatus('NAPP! Trykk Space eller Enter NÅ!');
  },
  onMiss: () => {
    setStatus('Fisken glapp unna – prøv igjen med Space / Enter!');
  },
  onTooEarly: () => {
    setStatus('Litt tidlig – vent til du ser NAPP!');
  },
  onCatch: async (item, rareBonus = null) => {
    const totalCoins = item.coins + (rareBonus ? rareBonus.coins : 0);
    const totalCopper = item.copper + (rareBonus ? rareBonus.copper : 0);
    const totalXp = item.xp + (rareBonus ? rareBonus.xp : 0);

    state.player.coins = (state.player.coins ?? 0) + totalCoins;
    if (totalCopper > 0) {
      state.inventory.copper = (state.inventory.copper ?? 0) + totalCopper;
    }
    const leveledUp = grantXp(totalXp, true);
    trackQuestEvent('fish', 1);

    // Vis 3D-fisken som spretter høyt opp av dammen med vannsprut!
    world.showCaughtFish(item.color || 0x4ea8de, Boolean(rareBonus));

    if (rareBonus) {
      audio.playSfx('upgrade');
      setTimeout(() => audio.playSfx('chest'), 200);
      setTimeout(() => audio.playSfx('coin'), 420);
      setStatus(`SJELDEN 1-AV-50 BONUS! ${rareBonus.icon} ${rareBonus.name} + ${item.icon} ${item.name}!`);
    } else {
      audio.playSfx(item.copper > 0 || item.id === 'myntpose' ? 'chest' : 'collect');
      const extra = item.copper > 0 ? ` og +${item.copper} kobber` : '';
      setStatus(`Fangst! ${item.icon} ${item.name} (+${item.coins} mynter, +${item.xp} XP${extra})`);
    }

    render();
    await savePlayer(state.player);
    if (totalCopper > 0) {
      await upsertInventoryItem('copper', state.inventory.copper);
    }

    // La spilleren se 3D-fisken hoppe ut av dammen før fangst-feiringen popper opp!
    if (fishPopupTimer) clearTimeout(fishPopupTimer);
    fishPopupTimer = setTimeout(() => {
      fishPopupTimer = null;
      openFishModal(item, rareBonus, { totalCoins, totalCopper, totalXp, leveledUp });
    }, 420);
  },
});

function openFishModal(item, rareBonus, totals) {
  if (activeRealm) return;
  const isJackpot = Boolean(rareBonus);
  const fishName = t(`fish_${item.id}`);
  const rareName = isJackpot ? t(`rare_${rareBonus.id}`) : '';
  fishModalIconEl.textContent = isJackpot ? rareBonus.icon : item.icon;
  fishModalIconEl.classList.toggle('is-jackpot', isJackpot);
  fishModalTitleEl.textContent = isJackpot
    ? t('fishRareTitle', { name: rareName })
    : t('fishModalTitle', { name: fishName });
  fishModalSubEl.textContent = isJackpot
    ? t('fishRareSub', { fish: `${item.icon} ${fishName}` })
    : t('fishModalSub');

  if (isJackpot) {
    fishModalRareEl.hidden = false;
    fishModalRareEl.textContent = t('fishRarePill', { name: `${rareBonus.icon} ${rareName}` });
    launchConfetti();
  } else {
    fishModalRareEl.hidden = true;
  }

  fishModalGridEl.innerHTML = '';
  const chips = [
    { icon: item.icon, value: '1×', label: fishName, style: item.copper > 0 || item.id === 'myntpose' ? 'is-rare' : '' },
    { icon: '🪙', value: `+${totals.totalCoins}`, label: t('coins'), style: 'is-rare' },
    { icon: '⭐', value: `+${totals.totalXp}`, label: 'XP', style: 'is-rare' },
  ];
  if (totals.totalCopper > 0) {
    chips.push({ icon: '🔶', value: `+${totals.totalCopper}`, label: t('copper'), style: 'is-rare' });
  }
  if (isJackpot) {
    chips.unshift({ icon: rareBonus.icon, value: 'BONUS!', label: rareName, style: 'is-quest' });
  }
  if (totals.leveledUp) {
    chips.push({
      icon: '🎉',
      value: `${t('levelWord')} ${state.player.level}`,
      label: getTranslatedPlayerTitle(state.player.level ?? 1),
      style: 'is-quest',
    });
  }

  chips.forEach((chip, idx) => {
    const el = document.createElement('div');
    el.className = chip.style ? `loot-chip ${chip.style}` : 'loot-chip';
    el.style.animationDelay = `${idx * 65}ms`;
    el.innerHTML = `<span class="loot-chip-icon">${chip.icon}</span><strong class="loot-chip-value">${chip.value}</strong><span class="loot-chip-label">${chip.label}</span>`;
    fishModalGridEl.appendChild(el);
  });

  const mobileNow = document.body.classList.contains('is-mobile');
  if (fishModalCloseBtn) {
    fishModalCloseBtn.textContent = mobileNow ? t('lootSumAwesome') : t('lootSumAwesomeEnter');
  }
  fishModalOpen = true;
  pressedKeys.clear();
  updateMovement();
  fishModalEl.hidden = false;
  focusFirstInModal(fishModalEl, fishModalCloseBtn);
}

function closeFishModal() {
  if (!fishModalOpen) return;
  fishModalOpen = false;
  fishModalEl.hidden = true;
  maybeShowPendingPetOffer();
}

function getCabin() {
  return state.buildings[0];
}

function getOpenedChests() {
  if (!Array.isArray(state.player.openedChests)) {
    state.player.openedChests = [];
  }
  return state.player.openedChests;
}

const isMobileTouch = () =>
  window.matchMedia('(pointer: coarse)').matches ||
  navigator.maxTouchPoints > 0 ||
  window.innerWidth <= 720;

function syncMobileMode() {
  const mobile = isMobileTouch();
  document.body.classList.toggle('is-mobile', mobile);
  if (mobile) {
    // Fjern tastaturtekst som "(Enter)" fra knapper når du spiller på mobil
    if (confirmSlideBtn) confirmSlideBtn.textContent = 'Start!';
    if (lootSummaryCloseBtn) lootSummaryCloseBtn.textContent = t('lootSumAwesome');
    if (fishModalCloseBtn) fishModalCloseBtn.textContent = t('lootSumAwesome');
    if (casinoPlayBtn && casinoPlayBtn.textContent.includes('(Enter)')) {
      casinoPlayBtn.textContent = casinoTab === 'slots' ? t('casinoSpinBtn', { bet: casinoBet }) : t('casinoFlipBtn', { bet: casinoBet });
    }
    if (petModalMode === 'celebrate' && petPrimaryBtn) {
      petPrimaryBtn.textContent = t('petHurrayBtn');
    }
  }
  if (lootChatBtn) {
    lootChatBtn.textContent = mobile ? t('mobileChatBtn') : `💬 ${t('mobileChatBtn')} (Enter)`;
  }
}

syncMobileMode();
window.addEventListener('resize', syncMobileMode);

function setStatus(text) {
  let out = String(text || '');
  if (document.body.classList.contains('is-mobile')) {
    out = out
      .replace(/Trykk Enter eller Space NÅ!/gi, 'Trykk på Handl NÅ!')
      .replace(/Trykk Space eller Enter NÅ!/gi, 'Trykk på Handl NÅ!')
      .replace(/Trykk Enter eller Space/gi, 'Trykk på Handl')
      .replace(/Trykk Space eller Enter/gi, 'Trykk på Handl')
      .replace(/Trykk Space \(eller klikk[^)]*\)/gi, 'Trykk på Handl')
      .replace(/Trykk Enter for å bekrefte og starte – eller Esc for å avbryte\./gi, 'Trykk «Start!» for å gå inn.')
      .replace(/← ↑ → ↓ for å gå, Space eller klikk for å loote!/gi, 'Dra tommelen for å gå, trykk Handl for å loote!');
  }
  statusMessageEl.textContent = out;
}

function applyStaticTranslations() {
  document.querySelectorAll('[data-i18n]').forEach((el) => {
    const key = el.getAttribute('data-i18n');
    el.textContent = t(key);
  });
  chatInputEl.placeholder = t('chatPlaceholder');
  languageSelectEl.value = getLanguagePreference();
  syncMobileMode();
}

function getZoneDisplayName(zoneId, fallback = '') {
  if (zoneId === 'home') return t('zoneHome');
  if (zoneId === 'village') return t('zoneVillage');
  if (zoneId === 'forest') return t('zoneForest');
  if (zoneId === 'island') return t('zoneIsland');
  return fallback;
}

function formatCostText(cost) {
  const parts = [
    `${cost.wood} ${t('wood').toLowerCase()}`,
    `${cost.stone} ${t('stone').toLowerCase()}`,
  ];
  if (cost.copper > 0) {
    parts.push(`${cost.copper} ${t('copper').toLowerCase()}`);
  }
  return parts.join(', ');
}

function getTranslatedBuildingName(level) {
  if (level >= 5) return t('building_5');
  if (level === 4) return t('building_4');
  if (level === 3) return t('building_3');
  if (level === 2) return t('building_2');
  return t('building_1');
}

function getTranslatedUpgradeLabel(level) {
  const current = getTranslatedBuildingName(level).toLowerCase();
  const next = getTranslatedBuildingName(level + 1).toLowerCase();
  if (current === next) return t('upgradeSame', { name: current });
  return t('upgradeTo', { name: next });
}

function getTranslatedPlayerTitle(level) {
  const clamped = Math.max(1, Math.min(8, level || 1));
  return t(`title_${clamped}`);
}

// Oppdaterer tallene og knappene på skjermen
function render() {
  const cabin = getCabin();
  const cost = getUpgradeCost(cabin.level);
  const canAfford =
    state.inventory.wood >= cost.wood &&
    state.inventory.stone >= cost.stone &&
    (state.inventory.copper ?? 0) >= cost.copper;
  const costText = formatCostText(cost);

  woodCountEl.textContent = state.inventory.wood;
  stoneCountEl.textContent = state.inventory.stone;
  copperCountEl.textContent = state.inventory.copper ?? 0;
  coinsCountEl.textContent = state.player.coins ?? 0;

  // Oppdater XP-bar og nivå
  const level = state.player.level ?? 1;
  const xp = state.player.xp ?? 0;
  const needed = getXpForNextLevel(level);
  playerTitleEl.textContent = getTranslatedPlayerTitle(level);
  playerLevelEl.textContent = level;
  playerXpTextEl.textContent = `${xp} / ${needed} XP`;
  xpBarFillEl.style.width = `${Math.min(100, Math.round((xp / needed) * 100))}%`;

  // Vis lite merke på Oppdrag-knappen hvis noe er klart til å hentes
  const quests = Array.isArray(state.player.quests) ? state.player.quests : [];
  const readyCount = quests.filter((q) => {
    const def = getQuestDefinition(q.id);
    return def && q.progress >= def.target;
  }).length;
  questsBadgeEl.hidden = readyCount === 0;
  questsBadgeEl.textContent = String(readyCount);

  if (questsOpen) {
    renderQuestsList();
  }

  buildingNameEl.textContent = getTranslatedBuildingName(cabin.level);
  buildingLevelEl.textContent = cabin.level;
  if (canAfford && (!isOnProperty || activeRealm)) {
    upgradeCostEl.textContent = t('readyGoHome', { cost: costText });
  } else {
    upgradeCostEl.textContent = costText;
  }
  upgradeBtn.textContent = getTranslatedUpgradeLabel(cabin.level);
  upgradeBtn.disabled = !canAfford || !isOnProperty || Boolean(activeRealm) || Boolean(visitingPlot);

  gameTimerEl.textContent = timeLeft;
  roundScoreEl.textContent = roundScore;
  slideTimerEl.textContent = activeRealm === 'slide' ? String(slideRemainingMeters) : timeLeft;
  slideScoreEl.textContent = roundScore;
  lootTimerEl.textContent = timeLeft;
  lootScoreEl.textContent = roundScore;
  startLootBtn.disabled = roundActive || cooldownLeft > 0 || !nearPortal;
  startLootBtn.textContent =
    cooldownLeft > 0
      ? t('cooldownBtn', { sec: cooldownLeft })
      : nearPortal
        ? `${nearPortal.icon} ${t(`district_${nearPortal.districtId}`)}`
        : 'Gå til en P-portal';
  startGameBtn.disabled = roundActive || cooldownLeft > 0 || !nearSlidePortal;
  startGameBtn.textContent =
    cooldownLeft > 0
      ? t('cooldownBtn', { sec: cooldownLeft })
      : nearSlidePortal
        ? '🌊 Vannsklie!'
        : 'S-portal (Vannsklie)';

  if (gearShopOpen) {
    renderGearShop();
  }
  if (casinoOpen) {
    renderCasinoUI();
  }

  if (marketOpen) {
    renderMarketTrades();
  }
  if (characterOpen) {
    renderCharacterOptions();
  }
  if (decorOpen) {
    renderDecorOptions();
  }
}

// Tegner alle byttehandler inni Byttemarked-vinduet
function ownsGear(gearId) {
  return state.entitlements.some(
    (entry) => entry.entitlementKey === gearId && entry.isActive !== false
  );
}

function hasIslandPass() {
  return ownsGear(ISLAND_UNLOCK.entitlementKey);
}

function openFerryModal(side = 'mainland') {
  if (activeRealm || ferryActive) return;
  if (menuOpen) closeMenuModal();
  if (questsOpen) closeQuestsModal();
  if (characterOpen) closeCharacterModal();
  if (decorOpen) closeDecorModal();
  if (marketOpen) closeMarket();
  if (gearShopOpen) closeGearShop();
  if (casinoOpen) closeCasino();
  if (arcadeOpen) closeArcade();
  if (npcOpen) closeNpcModal();
  if (chatOpen) closeChat();

  ferrySide = side;
  ferryOpen = true;
  pressedKeys.clear();
  updateMovement();

  const level = state.player.level ?? 1;
  const coins = state.player.coins ?? 0;
  const unlocked = hasIslandPass();

  if (side === 'island') {
    ferryIconEl.textContent = '⛴️';
    ferryTitleEl.textContent = 'Ferje tilbake til fastlandet';
    ferrySubEl.textContent = 'Hjemreisen fra Gulløya er alltid gratis!';
    ferryInfoEl.innerHTML =
      '🌴 Du forlater <strong>Gulløya</strong> og seiler tilbake til Østbyen-kaien.<br/>🎫 Pris: <strong>Gratis (0 mynter)</strong>';
    ferryConfirmBtn.textContent = 'Seil tilbake (Gratis)';
    ferryConfirmBtn.disabled = false;
  } else if (!unlocked) {
    const reqLvl = ISLAND_UNLOCK.requiredLevel;
    const passPrice = ISLAND_UNLOCK.passPriceCoins;
    const lvlOk = level >= reqLvl;
    const coinsOk = coins >= passPrice;
    ferryIconEl.textContent = '🏝️';
    ferryTitleEl.textContent = 'Lås opp Gulløya!';
    ferrySubEl.textContent = 'Eksklusiv tropisk ferjeøy med 3 storskatter & Skatteøya-portalen!';
    ferryInfoEl.innerHTML =
      `${lvlOk ? '✅' : '🔒'} Krav: <strong>Nivå ${reqLvl}</strong> (du er nivå ${level})<br/>` +
      `${coinsOk ? '✅' : '🪙'} Engangspris Ferje-pass: <strong>${passPrice} mynter</strong> (du har ${coins})<br/>` +
      `⛴️ Etter opplåsing: <strong>${ISLAND_UNLOCK.ticketPriceCoins} mynter</strong> per overfart · hjemreise alltid <strong>gratis</strong>!<br/>` +
      `🌴 På Gulløya: <strong>3 store skattekister</strong> + <strong>Skatteøya</strong> (+50 % mynter!)`;
    ferryConfirmBtn.textContent = lvlOk
      ? `Kjøp Ferje-pass (${passPrice} mynter)`
      : `Låst (krever nivå ${reqLvl})`;
    ferryConfirmBtn.disabled = !lvlOk || !coinsOk;
  } else {
    const fare = ISLAND_UNLOCK.ticketPriceCoins;
    const canPay = coins >= fare;
    ferryIconEl.textContent = '⛴️';
    ferryTitleEl.textContent = 'Ferje til Gulløya';
    ferrySubEl.textContent = 'Ferje-pass er aktivt! Klar for overfart?';
    ferryInfoEl.innerHTML =
      `🎫 Billett ut til Gulløya: <strong>${fare} mynter</strong> (du har ${coins})<br/>` +
      `🏡 Hjemreise til fastlandet: <strong>Gratis (0 mynter)</strong><br/>` +
      `🌴 Eksklusivt på øya: 3 storskatter &amp; <strong>Skatteøya-portalen</strong>!`;
    ferryConfirmBtn.textContent = canPay
      ? `Ta ferjen (${fare} mynter)`
      : `Trenger ${fare - coins} mynter til`;
    ferryConfirmBtn.disabled = !canPay;
  }

  ferryModalEl.hidden = false;
  audio.playSfx('click');
  focusFirstInModal(ferryModalEl, ferryConfirmBtn.disabled ? ferryCancelBtn : ferryConfirmBtn);
}

function closeFerryModal() {
  ferryOpen = false;
  ferryModalEl.hidden = true;
}

function startFerryCrossing(direction) {
  ferryActive = true;
  pressedKeys.clear();
  updateMovement();
  if (ferryOverlayEl) {
    ferryOverlayTextEl.textContent =
      direction === 'toIsland'
        ? '⛴️ Seiler til Gulløya...'
        : '⛴️ Seiler tilbake til fastlandet...';
    ferryOverlayEl.hidden = false;
  }
  audio.playSfx('splash');
  world.startFerryTrip(direction, (arrivedDir) => {
    ferryActive = false;
    if (ferryOverlayEl) ferryOverlayEl.hidden = true;
    if (arrivedDir === 'toIsland') {
      world.celebrateLoot(true);
      audio.playSfx('upgrade');
      setStatus('🌴 Velkommen til Gulløya! Utforsk storskattene og Skatteøya-portalen!');
    } else {
      audio.playSfx('collect');
      setStatus('⚓ Tilbake på fastlandet ved Østbyen-kaien!');
    }
    render();
  });
}

async function handleFerryConfirm() {
  if (ferryActive) return;
  if (ferrySide === 'island') {
    closeFerryModal();
    startFerryCrossing('toMainland');
    return;
  }

  const level = state.player.level ?? 1;
  const coins = state.player.coins ?? 0;

  if (!hasIslandPass()) {
    if (level < ISLAND_UNLOCK.requiredLevel || coins < ISLAND_UNLOCK.passPriceCoins) return;
    state.player.coins = coins - ISLAND_UNLOCK.passPriceCoins;
    state.entitlements = await grantEntitlement(ISLAND_UNLOCK.entitlementKey, 'shop');
    if (typeof world.setIslandUnlocked === 'function') {
      world.setIslandUnlocked(true);
    }
    closeFerryModal();
    world.celebrateLoot(true);
    launchConfetti();
    audio.playSfx('upgrade');
    setTimeout(() => audio.playSfx('chest'), 220);
    grantXp(60, true);
    render();
    await savePlayer(state.player);
    openQuestNotice({
      icon: '🏝️',
      title: 'Gulløya er låst opp! 🎉',
      text: 'Gratulerer! Du har nå Ferje-pass til Gulløya! Snakk med ferjekaien igjen for å seile over (15 mynter per tur – alltid gratis hjem).',
      reward: 'Prestasjon: +60 XP · 3 storskatter & Skatteøya venter!',
      isComplete: true,
    });
    return;
  }

  const fare = ISLAND_UNLOCK.ticketPriceCoins;
  if (coins < fare) return;
  state.player.coins = coins - fare;
  closeFerryModal();
  render();
  await savePlayer(state.player);
  startFerryCrossing('toIsland');
}

function getEquipped() {
  if (!state.player.equippedGear || typeof state.player.equippedGear !== 'object') {
    state.player.equippedGear = {};
  }
  return state.player.equippedGear;
}

function getPetHunger() {
  if (typeof state.player.petHunger !== 'number') {
    state.player.petHunger = 100;
  }
  return Math.max(0, Math.min(100, state.player.petHunger));
}

function ownsPet(petId) {
  if (!petId || petId === 'none') return true;
  return ownsGear(`pet_${petId}`);
}

function getPetNoticeSeen() {
  if (!Array.isArray(state.player.petNoticeSeen)) {
    state.player.petNoticeSeen = [];
  }
  return state.player.petNoticeSeen;
}

let activeHolidayInfo = getHolidayInfo(new Date(), 'auto');
let holidayBannerDismissed = false;
let lastCelebratedHolidayKey = null;
let holidayBannerFadeTimer = null;
let holidayBannerHideTimer = null;

function clearHolidayBannerTimers() {
  if (holidayBannerFadeTimer) {
    clearTimeout(holidayBannerFadeTimer);
    holidayBannerFadeTimer = null;
  }
  if (holidayBannerHideTimer) {
    clearTimeout(holidayBannerHideTimer);
    holidayBannerHideTimer = null;
  }
}

function applySeasonAndHoliday(override = null, showBanner = true) {
  const chosen = override !== null ? override : (state.player.seasonOverride || 'auto');
  activeHolidayInfo = getHolidayInfo(new Date(), chosen);
  if (seasonSelectEl) seasonSelectEl.value = chosen;

  if (typeof world.setSeasonTheme === 'function') {
    world.setSeasonTheme(activeHolidayInfo.season);
  }
  if (typeof world.setHolidayDecor === 'function') {
    world.setHolidayDecor(activeHolidayInfo.holidayId);
  }

  clearHolidayBannerTimers();
  if (holidayBannerEl) {
    if (!activeHolidayInfo.greeting || !showBanner || holidayBannerDismissed) {
      holidayBannerEl.hidden = true;
      holidayBannerEl.classList.remove('is-fading');
    } else {
      holidayBannerEl.hidden = false;
      holidayBannerEl.className = `holiday-banner ${activeHolidayInfo.bannerTheme || ''}`;
      if (holidayBannerIconEl) holidayBannerIconEl.textContent = activeHolidayInfo.icon || '✨';
      if (holidayBannerTitleEl) holidayBannerTitleEl.textContent = activeHolidayInfo.greeting;
      if (holidayBannerSubEl) holidayBannerSubEl.textContent = activeHolidayInfo.sub || '';

      // Fad ut og skjul automatisk etter 10 sekunder!
      holidayBannerFadeTimer = setTimeout(() => {
        holidayBannerFadeTimer = null;
        if (holidayBannerEl && !holidayBannerEl.hidden) {
          holidayBannerEl.classList.add('is-fading');
        }
      }, 9200);
      holidayBannerHideTimer = setTimeout(() => {
        holidayBannerHideTimer = null;
        holidayBannerDismissed = true;
        if (holidayBannerEl) {
          holidayBannerEl.hidden = true;
          holidayBannerEl.classList.remove('is-fading');
        }
      }, 10000);
    }
  }

  const celebKey = `${activeHolidayInfo.holidayId || ''}-${chosen}`;
  if (activeHolidayInfo.celebrate && lastCelebratedHolidayKey !== celebKey) {
    lastCelebratedHolidayKey = celebKey;
    launchHolidayConfetti(activeHolidayInfo.colors);
  }
}

function launchHolidayConfetti(colors) {
  if (!confettiLayerEl) return;
  const palette = colors && colors.length > 0 ? colors : ['#ffd54f', '#38bdf8', '#f472b6', '#ffffff'];
  for (let i = 0; i < 36; i += 1) {
    const piece = document.createElement('span');
    piece.className = 'confetti-piece';
    piece.style.left = `${Math.random() * 100}%`;
    piece.style.backgroundColor = palette[i % palette.length];
    piece.style.setProperty('--drift-x', `${(Math.random() - 0.5) * 180}px`);
    piece.style.animationDuration = `${2.0 + Math.random() * 1.4}s`;
    piece.style.animationDelay = `${Math.random() * 0.45}s`;
    confettiLayerEl.appendChild(piece);
    setTimeout(() => piece.remove(), 3800);
  }
}

function launchConfetti() {
  if (!confettiLayerEl) return;
  const colors = ['#ffd54f', '#ff5ee5', '#4ade80', '#38bdf8', '#fb7185', '#a78bfa', '#fb923c'];
  const count = 36;

  for (let i = 0; i < count; i += 1) {
    const piece = document.createElement('span');
    piece.className = 'confetti-piece';
    piece.style.left = `${Math.random() * 100}%`;
    piece.style.backgroundColor = colors[i % colors.length];
    piece.style.setProperty('--drift-x', `${(Math.random() - 0.5) * 180}px`);
    piece.style.animationDuration = `${1.8 + Math.random() * 1.2}s`;
    piece.style.animationDelay = `${Math.random() * 0.35}s`;
    confettiLayerEl.appendChild(piece);
    setTimeout(() => piece.remove(), 3400);
  }
}

function openPetUnlockModal(pet) {
  if (!pet || pet.id === 'none' || ownsPet(pet.id)) return;
  if (menuOpen) closeMenuModal();
  if (questsOpen) closeQuestsModal();
  if (characterOpen) closeCharacterModal();
  if (decorOpen) closeDecorModal();
  if (marketOpen) closeMarket();
  if (gearShopOpen) closeGearShop();
  if (npcOpen) closeNpcModal();
  if (chatOpen) closeChat();

  const coins = state.player.coins ?? 0;
  const price = pet.priceCoins ?? 200;
  const canAfford = coins >= price;
  const petName = t(`pet_${pet.id}`);

  petModalMode = 'unlock';
  petModalPet = pet;
  petModalOpen = true;
  pressedKeys.clear();
  updateMovement();
  if (typeof mallWorld !== 'undefined') mallWorld.setMovement(0, 0);

  petModalIconEl.textContent = pet.icon;
  petModalTitleEl.textContent = t('petUnlockTitle', { name: petName });
  petModalTextEl.textContent = canAfford
    ? t('petUnlockCanBuy', { level: pet.requiredLevel, icon: pet.icon, name: petName, price })
    : t('petUnlockNeedCoins', { level: pet.requiredLevel, icon: pet.icon, name: petName, price, missing: price - coins });
  petModalBonusEl.textContent = t('petBonusWhenFull', { bonus: pet.bonusSummary });

  petPrimaryBtn.textContent = t('petBuyNowBtn', { price });
  petPrimaryBtn.disabled = !canAfford;
  petSecondaryBtn.hidden = false;
  petSecondaryBtn.textContent = t('petLaterBtn');

  petModalEl.hidden = false;
  audio.playSfx('upgrade');
  focusFirstInModal(petModalEl, canAfford ? petPrimaryBtn : petSecondaryBtn);
}

function openPetCelebrationModal(pet) {
  if (gearShopOpen) closeGearShop();
  if (characterOpen) closeCharacterModal();
  if (menuOpen) closeMenuModal();
  if (questsOpen) closeQuestsModal();
  if (decorOpen) closeDecorModal();
  if (marketOpen) closeMarket();
  if (npcOpen) closeNpcModal();
  if (chatOpen) closeChat();

  const petCustomName = getAnimalName(pet.id);
  const petName = petCustomName || t(`pet_${pet.id}`);

  petModalMode = 'celebrate';
  petModalPet = pet;
  petModalOpen = true;
  pressedKeys.clear();
  updateMovement();
  if (typeof mallWorld !== 'undefined') mallWorld.setMovement(0, 0);

  petModalIconEl.textContent = pet.icon;
  petModalTitleEl.textContent = petCustomName
    ? `Hurra! Velkommen ${petCustomName}! 🎉`
    : t('petCelebTitle', { name: petName.toLowerCase() });
  petModalTextEl.textContent = t('petCelebText', { icon: pet.icon, name: petName });
  petModalBonusEl.textContent = t('petBonusActive', { bonus: pet.bonusSummary });

  petPrimaryBtn.textContent = document.body.classList.contains('is-mobile') ? t('petHurrayBtn') : t('petHurrayEnterBtn');
  petPrimaryBtn.disabled = false;
  petSecondaryBtn.hidden = true;

  petModalEl.hidden = false;
  launchConfetti();
  world.celebratePet();
  audio.playSfx('upgrade');
  setTimeout(() => audio.playSfx('chest'), 260);
  focusFirstInModal(petModalEl, petPrimaryBtn);
}

async function closePetModal(dismissed = false) {
  const pet = petModalPet;
  const mode = petModalMode;
  petModalOpen = false;
  petModalEl.hidden = true;
  petModalPet = null;

  if (dismissed && mode === 'unlock' && pet) {
    const seen = getPetNoticeSeen();
    if (!seen.includes(pet.id)) {
      seen.push(pet.id);
      await savePlayer(state.player);
    }
    setStatus(t('petLaterMsg', { icon: pet.icon, name: t(`pet_${pet.id}`) }));
  }
}

function getAnimalNamesMap() {
  if (!state.player.animalNames || typeof state.player.animalNames !== 'object') {
    state.player.animalNames = {};
  }
  return state.player.animalNames;
}

function getAnimalName(animalId) {
  const map = getAnimalNamesMap();
  return String(map[animalId] || '').trim();
}

function formatAnimalLabel(animalId, speciesLabel) {
  const custom = getAnimalName(animalId);
  return custom ? `${speciesLabel} «${custom}»` : speciesLabel;
}

function openAnimalNameModal({ animalId, icon = '🐾', speciesLabel = 'Dyr', isRequired = true, onDone = null } = {}) {
  if (!animalNameModalEl) return;
  if (gearShopOpen) closeGearShop();
  if (characterOpen) closeCharacterModal();
  if (decorOpen) closeDecorModal();
  if (petModalOpen) {
    petModalOpen = false;
    petModalEl.hidden = true;
  }
  if (menuOpen) closeMenuModal();
  if (typeof mallWorld !== 'undefined') mallWorld.setMovement(0, 0);

  animalNameContext = { animalId, icon, speciesLabel, isRequired, onDone };
  animalNameOpen = true;
  pressedKeys.clear();
  updateMovement();
  if (animalNameIconEl) animalNameIconEl.textContent = icon;
  if (animalNameTitleEl) {
    animalNameTitleEl.textContent = isRequired
      ? `Gi ${speciesLabel.toLowerCase()}en din et navn!`
      : `Endre navn på ${speciesLabel.toLowerCase()}en din`;
  }
  if (animalNameTextEl) {
    animalNameTextEl.textContent = isRequired
      ? `Alle dyr i spillet skal ha et navn! Hva skal ${icon} ${speciesLabel.toLowerCase()}en din hete?`
      : `Skriv et nytt barnevennlig navn (2–16 tegn).`;
  }
  if (animalNameInputEl) animalNameInputEl.value = getAnimalName(animalId);
  if (animalNameErrorEl) animalNameErrorEl.hidden = true;
  if (animalNameCancelBtn) animalNameCancelBtn.hidden = isRequired;
  animalNameModalEl.hidden = false;
  audio.playSfx('coin');
  focusFirstInModal(animalNameModalEl, animalNameInputEl);
}

function closeAnimalNameModal() {
  animalNameOpen = false;
  animalNameContext = null;
  if (animalNameModalEl) animalNameModalEl.hidden = true;
}

async function buyPet(pet) {
  if (!pet || pet.id === 'none' || ownsPet(pet.id)) return;
  const level = state.player.level ?? 1;
  const coins = state.player.coins ?? 0;
  const price = pet.priceCoins ?? 200;

  if (level < pet.requiredLevel) {
    setStatus(`Du låser opp ${pet.icon} ${t(`pet_${pet.id}`)} ved nivå ${pet.requiredLevel}.`);
    return;
  }
  if (coins < price) {
    setStatus(`Du trenger ${price - coins} mynter til for å kjøpe ${pet.icon} ${t(`pet_${pet.id}`)}.`);
    return;
  }

  state.player.coins = coins - price;
  state.entitlements = await grantEntitlement(`pet_${pet.id}`, 'shop');
  state.player.activePet = pet.id;
  state.player.petHunger = 100;

  const seen = getPetNoticeSeen();
  if (!seen.includes(pet.id)) seen.push(pet.id);
  if (pendingPetOfferId === pet.id) pendingPetOfferId = null;

  syncGearAndPet();
  render();
  await savePlayer(state.player);

  // Alle dyr skal ha navn som man velger når man får dem!
  openAnimalNameModal({
    animalId: pet.id,
    icon: pet.icon,
    speciesLabel: t(`pet_${pet.id}`),
    isRequired: true,
    onDone: (chosenName) => {
      syncGearAndPet();
      setStatus(`Hurra! Du fikk ${pet.icon} ${chosenName}!`);
      openPetCelebrationModal(pet);
    },
  });
}

function maybeShowPendingPetOffer() {
  if (activeRealm || petModalOpen || lootSummaryOpen || slideSummaryOpen || fishModalOpen || questNoticeOpen || !pendingPetOfferId) return;
  const pet = PETS.find((p) => p.id === pendingPetOfferId);
  pendingPetOfferId = null;
  if (pet && !ownsPet(pet.id)) {
    openPetUnlockModal(pet);
  }
}

function getCurrentActivePet() {
  const level = state.player.level ?? 1;
  const chosenPetId = state.player.activePet || 'none';
  const pet = PETS.find((p) => p.id === chosenPetId);
  if (pet && pet.id !== 'none' && level >= pet.requiredLevel && ownsPet(pet.id)) {
    return pet;
  }
  return null;
}

function getActivePetBonus() {
  const pet = getCurrentActivePet();
  return getPetBonus(pet ? pet.id : 'none', getPetHunger());
}

function syncGearAndPet() {
  const equipped = getEquipped();
  const horseName = getAnimalName('horse');
  world.setPlayerEquipped(equipped, getEquippedSpeedMultiplier(equipped.feet), horseName);

  const pet = getCurrentActivePet();
  const petLabel = pet ? getAnimalName(pet.id) || t(`pet_${pet.id}`) : '';
  world.setActivePet(pet ? pet.id : 'none', petLabel);


  if (activeRealm === 'mall') {
    mallWorld.refreshPlayer({
      appearance: state.player.appearance,
      equipped,
      activePet: pet ? pet.id : 'none',
    });
  }
}

async function buyPetFood(food) {
  const pet = getCurrentActivePet();
  if (!pet) {
    setStatus('Du må låse opp og velge et kjæledyr først (Katt lvl 10 / Hund lvl 20).');
    return;
  }
  const coins = state.player.coins ?? 0;
  if (coins < food.priceCoins) {
    setStatus('Du trenger litt flere mynter til kjæledyrmat.');
    return;
  }

  state.player.coins = coins - food.priceCoins;
  state.player.petHunger = Math.min(100, getPetHunger() + food.restoreHunger);
  audio.playSfx('collect');
  setStatus(
    t('msgFedPet', {
      pet: `${pet.icon} ${t(`pet_${pet.id}`)}`,
      food: t(`food_${food.id}`),
      hunger: Math.round(state.player.petHunger),
    })
  );
  render();
  renderGearShop();
  await savePlayer(state.player);
}

// Råvarepakker i Jernvare-butikken inni Kjøpesenteret
const HARDWARE_BUNDLES = [
  {
    id: 'bundle_wood_stone',
    icon: '🪵',
    titleNo: 'Byggepakke (8 tre + 6 stein)',
    titleEn: 'Builder Pack (8 wood + 6 stone)',
    detailNo: 'Praktisk pakke for å oppgradere boligen din raskere!',
    detailEn: 'Handy pack to upgrade your home faster!',
    priceCoins: 35,
    give: { wood: 8, stone: 6 },
  },
  {
    id: 'bundle_copper',
    icon: '🔶',
    titleNo: 'Kobberkasse (3 kobber)',
    titleEn: 'Copper Crate (3 copper)',
    detailNo: 'Ekte malm rett fra Jernvare-disken!',
    detailEn: 'Fresh ore straight from the Hardware counter!',
    priceCoins: 45,
    give: { copper: 3 },
  },
];

const MALL_STORES = [
  {
    id: 'hardware',
    cls: 'is-hardware',
    icon: '🔨',
    titleNo: 'Jernvare',
    titleEn: 'Hardware Store',
    descNo: 'Byggepakker, råvarer & hagepynt til tomten din',
    descEn: 'Materials, tools & garden decor for your plot',
  },
  {
    id: 'clothes',
    cls: 'is-clothes',
    icon: '👕',
    titleNo: 'Klesbutikk',
    titleEn: 'Clothing Store',
    descNo: 'Solbriller, skjerf, klær, hatter & farger',
    descEn: 'Sunglasses, scarf, outfits, hats & colors',
  },
  {
    id: 'pets',
    cls: 'is-pets',
    icon: '🐾',
    titleNo: 'Dyrebutikk',
    titleEn: 'Pet Shop',
    descNo: 'Katt (lvl 10), Hund (lvl 20) & god kjæledyrmat',
    descEn: 'Cat (Lv 10), Dog (Lv 20) & tasty pet food',
  },
  {
    id: 'sport',
    cls: 'is-sport',
    icon: '🛴',
    titleNo: 'Sport & Fritid',
    titleEn: 'Sport & Gear',
    descNo: 'Rulleskøyter (+6 % fart) & Skateboard (+10 % fart)',
    descEn: 'Roller skates (+6% speed) & Skateboard (+10%)',
  },
  {
    id: 'lt',
    cls: 'is-lt',
    icon: '✨',
    titleNo: 'Gull & LT-galleri',
    titleEn: 'Gold & LT Gallery',
    descNo: 'Eksklusive fremtidige LootBuds-skatter',
    descEn: 'Exclusive upcoming LootBuds treasures',
  },
];

async function buyHardwareBundle(bundle) {
  const coins = state.player.coins ?? 0;
  if (coins < bundle.priceCoins) {
    setStatus(t('msgNeedResources'));
    return;
  }
  state.player.coins = coins - bundle.priceCoins;
  for (const [k, amount] of Object.entries(bundle.give)) {
    state.inventory[k] = (state.inventory[k] ?? 0) + amount;
    await upsertInventoryItem(k, state.inventory[k]);
  }
  const isNo = document.documentElement.lang === 'no';
  audio.playSfx('collect');
  setStatus(`🔨 Kjøpte ${isNo ? bundle.titleNo : bundle.titleEn}!`);
  render();
  renderGearShop();
  await savePlayer(state.player);
}

function appendGearItemRow(item, coins, playerLevel, equipped) {
  const owned = ownsGear(item.id);
  const isEquipped = equipped[item.slot] === item.id;
  const reqLevel = item.requiredLevel || 1;
  const levelLocked = !owned && playerLevel < reqLevel;
  const itemName = t(`gear_${item.id}`);

  const row = document.createElement('div');
  row.className = levelLocked ? 'trade-row is-future' : 'trade-row';

  const info = document.createElement('div');
  info.className = 'trade-info';

  const title = document.createElement('div');
  title.className = 'trade-title';
  title.textContent = item.isAnimal && owned
    ? `${item.icon} ${formatAnimalLabel(item.id, itemName)}`
    : `${item.icon} ${itemName}`;

  const detail = document.createElement('div');
  detail.className = 'trade-detail';
  detail.textContent = owned
    ? `${t('ownedTag')} · ${item.description || ''}`
    : levelLocked
      ? `🔒 lvl ${reqLevel} · ${t('priceTag', { price: item.priceCoins })}${item.speedMultiplier > 1 ? ` · +${Math.round((item.speedMultiplier - 1) * 100)} % fart` : ''}`
      : `${t('priceTag', { price: item.priceCoins })}${item.speedMultiplier > 1 ? ` · +${Math.round((item.speedMultiplier - 1) * 100)} % fart` : ''}`;

  info.append(title, detail);
  row.appendChild(info);

  const btnWrap = document.createElement('div');
  btnWrap.className = 'decor-row-actions';
  if (owned && item.isAnimal) {
    const renameBtn = document.createElement('button');
    renameBtn.type = 'button';
    renameBtn.className = 'pet-rename-btn';
    renameBtn.textContent = getAnimalName(item.id) ? '✏️' : 'Navn';
    renameBtn.title = 'Gi hesten navn';
    renameBtn.addEventListener('click', () => {
      openAnimalNameModal({
        animalId: item.id,
        icon: item.icon,
        speciesLabel: itemName,
        isRequired: !getAnimalName(item.id),
        onDone: () => {
          syncGearAndPet();
          openGearShop(mallView);
        },
      });
    });
    btnWrap.appendChild(renameBtn);
  }
  const btn = document.createElement('button');
  btn.type = 'button';
  if (owned) {
    btn.textContent = isEquipped ? t('unequipBtn') : t('equipBtn');
    btn.className = isEquipped ? 'close-btn' : '';
    btn.addEventListener('click', () => toggleEquipGear(item));
  } else if (levelLocked) {
    btn.textContent = `🔒 lvl ${reqLevel}`;
    btn.disabled = true;
  } else {
    btn.textContent = t('buyBtn', { price: item.priceCoins });
    btn.disabled = coins < item.priceCoins;
    btn.addEventListener('click', () => buyGearItem(item));
  }
  btnWrap.appendChild(btn);
  row.appendChild(btnWrap);
  gearShopListEl.appendChild(row);
}

function renderGearShop() {
  const isNo = document.documentElement.lang === 'no';
  const equipped = getEquipped();
  const coins = state.player.coins ?? 0;
  const playerLevel = state.player.level ?? 1;

  if (mallView === 'hall') {
    if (gearShopTitleEl) gearShopTitleEl.textContent = isNo ? '🛍️ Kjøpesenteret' : '🛍️ Shopping Mall';
    if (gearShopSubEl) gearShopSubEl.textContent = isNo ? `Dine mynter: ${coins} · Velg hvilken butikk du vil gå inn i!` : `Your coins: ${coins} · Pick a store to enter!`;
    if (mallBreadcrumbEl) mallBreadcrumbEl.hidden = true;
    if (mallHallGridEl) {
      mallHallGridEl.hidden = false;
      mallHallGridEl.innerHTML = '';
      for (const store of MALL_STORES) {
        const card = document.createElement('button');
        card.type = 'button';
        card.className = `mall-store-card ${store.cls}`;
        card.innerHTML =
          `<span class="mall-store-icon">${store.icon}</span>` +
          `<span class="mall-store-title">${isNo ? store.titleNo : store.titleEn}</span>` +
          `<span class="mall-store-desc">${isNo ? store.descNo : store.descEn}</span>` +
          `<span class="mall-store-enter">${isNo ? 'Gå inn →' : 'Enter →'}</span>`;
        card.addEventListener('click', () => {
          mallView = store.id;
          audio.playSfx('click');
          renderGearShop();
          focusFirstInModal(gearShopModalEl);
        });
        mallHallGridEl.appendChild(card);
      }
    }
    gearShopListEl.hidden = true;
    gearShopListEl.innerHTML = '';
    return;
  }

  const activeStore = MALL_STORES.find((s) => s.id === mallView) || MALL_STORES[0];
  if (mallHallGridEl) mallHallGridEl.hidden = true;
  if (mallBreadcrumbEl) {
    mallBreadcrumbEl.hidden = false;
    mallShopBadgeEl.textContent = `${activeStore.icon} ${isNo ? activeStore.titleNo : activeStore.titleEn}`;
  }
  if (gearShopTitleEl) gearShopTitleEl.textContent = `${activeStore.icon} ${isNo ? activeStore.titleNo : activeStore.titleEn}`;
  if (gearShopSubEl) gearShopSubEl.textContent = isNo ? activeStore.descNo : activeStore.descEn;

  gearShopListEl.hidden = false;
  gearShopListEl.innerHTML = '';

  const coinsPill = document.createElement('div');
  coinsPill.className = 'mall-coins-pill';
  coinsPill.textContent = `🪙 ${coins} ${t('coins').toLowerCase()}`;
  gearShopListEl.appendChild(coinsPill);

  if (mallView === 'hardware') {
    const matHeading = document.createElement('div');
    matHeading.className = 'option-label';
    matHeading.textContent = isNo ? 'Råvarer & byggepakker' : 'Materials & builder packs';
    gearShopListEl.appendChild(matHeading);

    for (const bundle of HARDWARE_BUNDLES) {
      const row = document.createElement('div');
      row.className = 'trade-row';
      const info = document.createElement('div');
      info.className = 'trade-info';
      const title = document.createElement('div');
      title.className = 'trade-title';
      title.textContent = `${bundle.icon} ${isNo ? bundle.titleNo : bundle.titleEn}`;
      const detail = document.createElement('div');
      detail.className = 'trade-detail';
      detail.textContent = `${isNo ? bundle.detailNo : bundle.detailEn} · ${t('priceTag', { price: bundle.priceCoins })}`;
      info.append(title, detail);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = t('buyBtn', { price: bundle.priceCoins });
      btn.disabled = coins < bundle.priceCoins;
      btn.addEventListener('click', () => buyHardwareBundle(bundle));
      row.append(info, btn);
      gearShopListEl.appendChild(row);
    }

    const decorHeading = document.createElement('div');
    decorHeading.className = 'option-label';
    decorHeading.style.marginTop = '8px';
    decorHeading.textContent = isNo ? 'Pynt & hageutstyr til eiendommen din' : 'Decor & garden gear for your plot';
    gearShopListEl.appendChild(decorHeading);

    const placedList = getPropertyDecor();
    for (const dItem of DECOR_ITEMS) {
      if (dItem.free) continue;
      const owned = ownsDecor(dItem.id);
      const placed = placedList.includes(dItem.id);
      const reqLevel = dItem.requiredLevel || 1;
      const levelLocked = !owned && playerLevel < reqLevel;
      const dName = `${dItem.icon} ${isNo ? dItem.nameNo : dItem.nameEn}`;

      const row = document.createElement('div');
      row.className = levelLocked ? 'trade-row is-future' : 'trade-row';
      const info = document.createElement('div');
      info.className = 'trade-info';
      const title = document.createElement('div');
      title.className = 'trade-title';
      title.textContent = dName;
      const detail = document.createElement('div');
      detail.className = 'trade-detail';
      detail.textContent = owned
        ? t('ownedTag')
        : levelLocked
          ? `🔒 lvl ${reqLevel} · ${t('priceTag', { price: dItem.priceCoins })}`
          : t('priceTag', { price: dItem.priceCoins });
      info.append(title, detail);
      row.appendChild(info);

      const btn = document.createElement('button');
      btn.type = 'button';
      if (owned) {
        btn.textContent = placed ? t('decorOn') : t('decorOff');
        btn.className = placed ? 'close-btn' : '';
        btn.addEventListener('click', () => toggleDecorItem(dItem));
      } else if (levelLocked) {
        btn.textContent = `🔒 lvl ${reqLevel}`;
        btn.disabled = true;
      } else {
        btn.textContent = t('buyBtn', { price: dItem.priceCoins });
        btn.disabled = coins < dItem.priceCoins;
        btn.addEventListener('click', () => buyDecorItem(dItem));
      }
      row.appendChild(btn);
      gearShopListEl.appendChild(row);
    }
    return;
  }

  if (mallView === 'clothes') {
    const accHeading = document.createElement('div');
    accHeading.className = 'option-label';
    accHeading.textContent = isNo ? 'Tilbehør til karakteren' : 'Character accessories';
    gearShopListEl.appendChild(accHeading);
    for (const item of GEAR_ITEMS.filter((g) => g.slot === 'face' || g.slot === 'neck')) {
      appendGearItemRow(item, coins, playerLevel, equipped);
    }

    const wardrobeRow = document.createElement('div');
    wardrobeRow.className = 'trade-row';
    const wInfo = document.createElement('div');
    wInfo.className = 'trade-info';
    wInfo.innerHTML =
      `<div class="trade-title">👗 ${isNo ? 'Prøverom (klær, hatter & farger)' : 'Fitting Room (outfits, hats & colors)'}</div>` +
      `<div class="trade-detail">${isNo ? 'Bytt genser, jakke, kjole, skjørt, hatt og farger gratis!' : 'Change outfit, hat and colors for free!'}</div>`;
    const wBtn = document.createElement('button');
    wBtn.type = 'button';
    wBtn.textContent = isNo ? 'Åpne prøverom' : 'Open Fitting Room';
    wBtn.addEventListener('click', () => {
      closeGearShop();
      openCharacterModal();
    });
    wardrobeRow.append(wInfo, wBtn);
    gearShopListEl.appendChild(wardrobeRow);
    return;
  }

  if (mallView === 'sport') {
    for (const item of GEAR_ITEMS.filter((g) => g.slot === 'feet')) {
      appendGearItemRow(item, coins, playerLevel, equipped);
    }
    return;
  }

  if (mallView === 'pets') {
    const petShopHeading = document.createElement('div');
    petShopHeading.className = 'option-label';
    petShopHeading.textContent = t('petsLabel');
    gearShopListEl.appendChild(petShopHeading);

    const chosenPetId = state.player.activePet || 'none';
    for (const pet of PETS) {
      if (pet.id === 'none') continue;
      const unlocked = playerLevel >= pet.requiredLevel;
      const owned = ownsPet(pet.id);
      const isActive = owned && chosenPetId === pet.id;
      const petName = t(`pet_${pet.id}`);

      const row = document.createElement('div');
      row.className = unlocked || owned ? 'trade-row' : 'trade-row is-future';
      const info = document.createElement('div');
      info.className = 'trade-info';
      const title = document.createElement('div');
      title.className = 'trade-title';
      title.textContent = `${pet.icon} ${formatAnimalLabel(pet.id, petName)}`;
      const detail = document.createElement('div');
      detail.className = 'trade-detail';
      detail.textContent = owned
        ? `${t('ownedTag')} · ${pet.bonusSummary}`
        : unlocked
          ? `${t('priceTag', { price: pet.priceCoins })} · ${pet.bonusSummary}`
          : `🔒 lvl ${pet.requiredLevel} · ${t('priceTag', { price: pet.priceCoins })} · ${pet.bonusSummary}`;
      info.append(title, detail);
      row.appendChild(info);

      const btnWrap = document.createElement('div');
      btnWrap.className = 'decor-row-actions';
      const btn = document.createElement('button');
      btn.type = 'button';
      if (owned) {
        btn.textContent = isActive ? 'Aktiv' : 'Ta med';
        btn.className = isActive ? 'close-btn' : '';
        btn.addEventListener('click', async () => {
          state.player.activePet = isActive ? 'none' : pet.id;
          syncGearAndPet();
          syncChatScopeUI();
          updateFriendsBadge();
          renderGearShop();
          await savePlayer(state.player);
        });
        const renameBtn = document.createElement('button');
        renameBtn.type = 'button';
        renameBtn.className = 'pet-rename-btn';
        renameBtn.textContent = getAnimalName(pet.id) ? '✏️' : 'Navn';
        renameBtn.title = 'Gi dyret navn';
        renameBtn.addEventListener('click', () => {
          openAnimalNameModal({
            animalId: pet.id,
            icon: pet.icon,
            speciesLabel: petName,
            isRequired: !getAnimalName(pet.id),
            onDone: () => {
              syncGearAndPet();
              openGearShop('pets');
            },
          });
        });
        btnWrap.append(renameBtn, btn);
      } else if (!unlocked) {
        btn.textContent = `🔒 lvl ${pet.requiredLevel}`;
        btn.disabled = true;
        btnWrap.appendChild(btn);
      } else {
        btn.textContent = t('buyBtn', { price: pet.priceCoins });
        btn.disabled = coins < pet.priceCoins;
        btn.addEventListener('click', () => buyPet(pet));
        btnWrap.appendChild(btn);
      }
      row.appendChild(btnWrap);
      gearShopListEl.appendChild(row);
    }

    const activePet = getCurrentActivePet();
    const hunger = getPetHunger();
    const foodHeading = document.createElement('div');
    foodHeading.className = 'option-label';
    foodHeading.style.marginTop = '8px';
    foodHeading.textContent = activePet
      ? t('petFoodTitle', {
          pet: `${activePet.icon} ${t(`pet_${activePet.id}`)}`,
          hunger: Math.round(hunger),
        })
      : t('petFoodLocked');
    gearShopListEl.appendChild(foodHeading);

    for (const food of PET_FOOD_ITEMS) {
      const foodName = t(`food_${food.id}`);
      const row = document.createElement('div');
      row.className = activePet ? 'trade-row' : 'trade-row is-future';
      const info = document.createElement('div');
      info.className = 'trade-info';
      const title = document.createElement('div');
      title.className = 'trade-title';
      title.textContent = `${food.icon} ${foodName}`;
      const detail = document.createElement('div');
      detail.className = 'trade-detail';
      detail.textContent = `+${food.restoreHunger}% · ${t('priceTag', { price: food.priceCoins })}`;
      info.append(title, detail);
      row.appendChild(info);

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = t('feedBtn', { price: food.priceCoins });
      btn.disabled = !activePet || coins < food.priceCoins || hunger >= 100;
      btn.addEventListener('click', () => buyPetFood(food));
      row.appendChild(btn);
      gearShopListEl.appendChild(row);
    }
    return;
  }

  // LT-galleri (fremtidig kosmetisk forhåndsvisning)
  for (const ltItem of LT_PRESTIGE_PREVIEW) {
    const row = document.createElement('div');
    row.className = 'trade-row is-future';
    const info = document.createElement('div');
    info.className = 'trade-info';
    const title = document.createElement('div');
    title.className = 'trade-title';
    title.textContent = `${ltItem.icon} ${isNo ? ltItem.nameNo : ltItem.nameEn}`;
    const detail = document.createElement('div');
    detail.className = 'trade-detail';
    detail.textContent = isNo ? 'Kun kosmetisk · Kommer med LT' : 'Cosmetic only · Coming with LT';
    info.append(title, detail);
    row.appendChild(info);
    const badge = document.createElement('span');
    badge.className = 'trade-badge';
    badge.textContent = 'LT';
    row.appendChild(badge);
    gearShopListEl.appendChild(row);
  }
}

async function buyGearItem(item) {
  const coins = state.player.coins ?? 0;
  const playerLevel = state.player.level ?? 1;
  if (ownsGear(item.id) || coins < item.priceCoins || playerLevel < (item.requiredLevel || 1)) {
    setStatus(t('msgNeedResources'));
    return;
  }

  state.player.coins = coins - item.priceCoins;
  state.entitlements = await grantEntitlement(item.id, 'shop');
  getEquipped()[item.slot] = item.id;

  syncGearAndPet();
  audio.playSfx('upgrade');
  render();
  renderGearShop();
  await savePlayer(state.player);

  if (item.isAnimal) {
    openAnimalNameModal({
      animalId: item.id,
      icon: item.icon,
      speciesLabel: t(`gear_${item.id}`),
      isRequired: true,
      onDone: (chosenName) => {
        syncGearAndPet();
        setStatus(`Hurra! Hesten din heter ${item.icon} ${chosenName}! (+32 % fart!)`);
        launchConfetti();
        audio.playSfx('upgrade');
      },
    });
  } else {
    setStatus(t('msgBoughtGear', { item: `${item.icon} ${t(`gear_${item.id}`)}` }));
  }
}

async function toggleEquipGear(item) {
  const equipped = getEquipped();
  if (equipped[item.slot] === item.id) {
    delete equipped[item.slot];
    setStatus(t('msgUnequippedGear', { item: t(`gear_${item.id}`) }));
  } else {
    equipped[item.slot] = item.id;
    setStatus(t('msgEquippedGear', { item: `${item.icon} ${t(`gear_${item.id}`)}` }));
  }
  syncGearAndPet();
  renderGearShop();
  await savePlayer(state.player);
}

function openMall3D() {
  if (activeRealm || ferryActive) return;
  if (menuOpen) closeMenuModal();
  if (questsOpen) closeQuestsModal();
  if (characterOpen) closeCharacterModal();
  if (decorOpen) closeDecorModal();
  if (marketOpen) closeMarket();
  if (gearShopOpen) closeGearShop();
  if (casinoOpen) closeCasino();
  if (arcadeOpen) closeArcade();
  if (npcOpen) closeNpcModal();
  if (chatOpen) closeChat();
  fishing.cancel();

  pressedKeys.clear();
  updateMovement();
  activeRealm = 'mall';
  nearMallStore = null;
  nearMallExit = false;
  mallOverlayEl.hidden = false;
  const activePet = getCurrentActivePet();
  mallWorld.start({
    appearance: state.player.appearance,
    equipped: getEquipped(),
    activePet: activePet ? activePet.id : 'none',
  });
  audio.playSfx('click');
  setStatus('🛍️ Velkommen inn i Kjøpesenteret! Gå bort til en butikk og trykk Enter / Space.');
  render();
}

function closeMall3D() {
  if (activeRealm !== 'mall') return;
  if (gearShopOpen) closeGearShop();
  if (characterOpen) closeCharacterModal();
  pressedKeys.clear();
  mallWorld.stop();
  mallOverlayEl.hidden = true;
  activeRealm = null;
  nearMallStore = null;
  nearMallExit = false;
  audio.playSfx('click');
  setStatus('Tilbake på torget i Landsbyen!');
  render();
}

function openGearShop(initialView = 'hall') {
  if (activeRealm && activeRealm !== 'mall') return;
  if (menuOpen) closeMenuModal();
  if (questsOpen) closeQuestsModal();
  if (characterOpen) closeCharacterModal();
  if (marketOpen) closeMarket();
  if (chatOpen) closeChat();
  mallView = initialView || 'hall';
  gearShopOpen = true;
  pressedKeys.clear();
  updateMovement();
  mallWorld.setMovement(0, 0);
  gearShopModalEl.hidden = false;
  renderGearShop();
  audio.playSfx('click');
  focusFirstInModal(gearShopModalEl);
}

function closeGearShop() {
  gearShopOpen = false;
  mallView = 'hall';
  gearShopModalEl.hidden = true;
}

function getHouseProfit() {
  return Math.round(state.player.casinoHouseProfit ?? 0);
}

function renderCasinoUI() {
  const coins = state.player.coins ?? 0;
  casinoCoinsEl.textContent = coins;
  const profit = getHouseProfit();
  casinoHouseProfitEl.textContent = profit >= 0 ? `+${profit}` : String(profit);

  casinoTabSlotsBtn.classList.toggle('is-active', casinoTab === 'slots');
  casinoTabCoinBtn.classList.toggle('is-active', casinoTab === 'coin');
  casinoSlotsViewEl.hidden = casinoTab !== 'slots';
  casinoCoinViewEl.hidden = casinoTab !== 'coin';

  casinoPickHeadsBtn.classList.toggle('is-active', casinoGuess === 'heads');
  casinoPickTailsBtn.classList.toggle('is-active', casinoGuess === 'tails');

  casinoBetsEl.innerHTML = '';
  for (const amount of CASINO_BETS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = amount === casinoBet ? 'choice-btn is-active' : 'choice-btn';
    btn.textContent = `${amount}`;
    btn.disabled = casinoSpinning;
    btn.addEventListener('click', () => {
      casinoBet = amount;
      renderCasinoUI();
    });
    casinoBetsEl.appendChild(btn);
  }

  casinoPlayBtn.textContent =
    casinoTab === 'slots'
      ? t('casinoSpinBtn', { bet: casinoBet })
      : t('casinoFlipBtn', { bet: casinoBet });
  casinoPlayBtn.disabled = casinoSpinning || coins < casinoBet;
}

function openCasino() {
  if (activeRealm) return;
  if (menuOpen) closeMenuModal();
  if (questsOpen) closeQuestsModal();
  if (characterOpen) closeCharacterModal();
  if (decorOpen) closeDecorModal();
  if (marketOpen) closeMarket();
  if (gearShopOpen) closeGearShop();
  if (npcOpen) closeNpcModal();
  if (chatOpen) closeChat();

  casinoOpen = true;
  pressedKeys.clear();
  updateMovement();
  casinoResultEl.className = 'casino-result';
  casinoResultEl.textContent = t('casinoPromptStart');
  casinoModalEl.hidden = false;
  renderCasinoUI();
  audio.playSfx('click');
  focusFirstInModal(casinoModalEl, casinoPlayBtn);
}

function closeCasino() {
  if (casinoSpinning) return;
  casinoOpen = false;
  casinoModalEl.hidden = true;
}

// --- Spillhallen (Issue #1: 3 enkle minispill!) ---
let cannonInviteOpen = false;
let cannonBetOpen = false;
let cannonBetContext = null; // { mode: 'bot'|'multiplayer', oppId, oppName, isCounterOffer }
let pendingCannonInvite = null;
let pendingOutgoingChallenge = null; // { duelId, oppId, oppName, bet }
let cannonActiveBet = 0; // innsats per spiller i pågående duell (pott = 2 * bet)
let cannonActiveDuelId = null;
let cannonOpponentId = null;
let cannonOpponentName = 'Robot-kaptein';
let cannonMode = 'bot';

function formatHearts(hp) {
  const n = Math.max(0, Math.min(3, hp));
  return '❤️'.repeat(n) + '🖤'.repeat(3 - n);
}

const cannonGame = createLazyGame(() => createCannonGame(cannonStageEl, {
  onStatus: (st) => {
    if (cannonOppNameEl) cannonOppNameEl.textContent = st.oppName;
    if (cannonMyNameEl) cannonMyNameEl.textContent = st.myName;
    if (cannonOppHpEl) cannonOppHpEl.textContent = formatHearts(st.oppHp);
    if (cannonMyHpEl) cannonMyHpEl.textContent = formatHearts(st.myHp);
  },
  onMove: (payload) => {
    if (cannonMode === 'multiplayer' && cannonOpponentId) {
      broadcastCannonEvent({
        kind: 'move',
        targetPlayerId: cannonOpponentId,
        x: typeof payload === 'object' ? payload.x : undefined,
        lane: typeof payload === 'object' ? payload.lane : payload,
      });
    }
  },
  onFire: (payload) => {
    audio.playSfx('splash');
    if (cannonMode === 'multiplayer' && cannonOpponentId) {
      broadcastCannonEvent({
        kind: 'fire',
        targetPlayerId: cannonOpponentId,
        x: typeof payload === 'object' ? payload.x : undefined,
        lane: typeof payload === 'object' ? payload.lane : payload,
      });
    }
  },
  onHitOpponent: (myRemainingHp) => {
    audio.playSfx('click');
    if (cannonMode === 'multiplayer' && cannonOpponentId) {
      broadcastCannonEvent({
        kind: 'hit',
        targetPlayerId: cannonOpponentId,
        hp: myRemainingHp,
      });
    }
  },
  onObstacleDamaged: (obsId, hp) => {
    if (cannonMode === 'multiplayer' && cannonOpponentId) {
      broadcastCannonEvent({
        kind: 'obs',
        targetPlayerId: cannonOpponentId,
        obsId,
        hp,
      });
    }
  },
  onMatchEnd: async (res) => {
    const bet = Math.max(0, Number(cannonActiveBet || 0));
    const pot = bet * 2;
    let coinsDelta = 0;
    let rewardLabel = '';
    const xpWon = res.won ? 45 : 15;
    if (bet > 0) {
      if (res.won) {
        coinsDelta = pot;
        state.player.coins = (state.player.coins ?? 0) + pot;
        rewardLabel = `🏆 +${pot} mynter fra potten! (netto +${bet}) · +${xpWon} XP`;
      } else {
        rewardLabel = `Mistet ${bet} mynter i potten · +${xpWon} XP`;
      }
    } else {
      coinsDelta = res.won ? 35 : 10;
      state.player.coins = (state.player.coins ?? 0) + coinsDelta;
      rewardLabel = `+${coinsDelta} mynter · +${xpWon} XP`;
    }
    const leveledUp = grantXp(xpWon, true);
    render();
    await savePlayer(state.player);
    closeCannonDuel(false);
    if (res.won) {
      launchConfetti();
      audio.playSfx('upgrade');
      setTimeout(() => audio.playSfx('chest'), 200);
    } else {
      audio.playSfx('collect');
    }
    openQuestNotice({
      icon: res.won ? '🏆' : '💣',
      title: res.won ? (bet > 0 ? `Vant potten på ${pot} 🪙! 🎉` : 'Seier i Kanon 3D! 🎉') : 'Duellen er over!',
      text: res.reason || (res.won ? 'Fulltreffer!' : 'God kamp! Prøv igjen.'),
      reward: `${rewardLabel}${leveledUp ? ` · 🎉 Nivå ${state.player.level}!` : ''}`,
      isComplete: res.won,
    });
  },
}), ['start']);

function sanitizeCannonBet(rawVal) {
  const n = Math.floor(Number(rawVal));
  if (!Number.isFinite(n) || n < 0) return 0;
  return n;
}

function renderCannonOpponentPicker() {
  if (!cannonOpponentListEl || !cannonBetContext) return;
  cannonOpponentListEl.innerHTML = '';
  const players = Array.isArray(remotePlayersList) ? remotePlayersList : [];
  if (players.length === 0) {
    const empty = document.createElement('span');
    empty.className = 'trade-detail';
    empty.textContent = 'Ingen andre spillere online akkurat nå – velg Robot-kaptein eller få en venn til å logge inn!';
    cannonOpponentListEl.appendChild(empty);
    return;
  }
  for (const rp of players) {
    const name = sanitizeDisplayName(rp.displayName, 'Spiller');
    const isSelected = cannonBetContext.oppId === rp.playerId;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = isSelected ? 'choice-btn is-active' : 'choice-btn';
    btn.textContent = `🟢 ${name} (lvl ${rp.level || 1})`;
    btn.addEventListener('click', () => {
      if (!cannonBetContext) return;
      cannonBetContext.oppId = rp.playerId;
      cannonBetContext.oppName = name;
      renderCannonOpponentPicker();
      updateCannonBetModalUI();
    });
    cannonOpponentListEl.appendChild(btn);
  }
}

function updateCannonBetModalUI() {
  if (!cannonBetInputEl || !cannonBetContext) return;
  const isBot = cannonBetContext.mode === 'bot';
  const isCounter = Boolean(cannonBetContext.isCounterOffer);
  const level = Number(state.player.level ?? 1);
  const balance = Math.max(0, Math.floor(Number(state.player.coins ?? 0)));
  const botMax = getBotMaxBet(level);
  const nextTier = getNextBotBetTier(level);
  const maxAllowed = isBot ? Math.min(balance, botMax) : balance;

  if (cannonModeTabsEl) cannonModeTabsEl.hidden = isCounter;
  if (cannonModeBotBtn) cannonModeBotBtn.classList.toggle('is-active', isBot);
  if (cannonModePlayersBtn) cannonModePlayersBtn.classList.toggle('is-active', !isBot);
  if (cannonOpponentPickerEl) cannonOpponentPickerEl.hidden = isBot || isCounter;

  if (cannonBotLimitNoteEl) {
    if (isBot) {
      cannonBotLimitNoteEl.hidden = false;
      cannonBotLimitNoteEl.textContent = nextTier
        ? `⚖️ Robot-kapteinen godtar maks ${botMax} 🪙 på Nivå ${level} (øker til ${nextTier.maxBet} på Nivå ${nextTier.level}). Ingen grense mot ekte spillere!`
        : `⚖️ Robot-kapteinen godtar maks ${botMax} 🪙 per duell (enklere enn ekte spillere!).`;
    } else {
      cannonBotLimitNoteEl.hidden = true;
    }
  }

  cannonBetInputEl.max = String(maxAllowed);
  const bet = sanitizeCannonBet(cannonBetInputEl.value);
  const pot = bet * 2;
  if (cannonBetBalanceEl) cannonBetBalanceEl.textContent = String(balance);
  if (cannonBetEachEl) cannonBetEachEl.textContent = String(bet);
  if (cannonBetPotEl) cannonBetPotEl.textContent = String(pot);

  cannonBetPresetBtns.forEach((btn) => {
    const val = Number(btn.dataset.bet);
    btn.classList.toggle('is-active', val === bet);
    btn.disabled = isBot && val > botMax;
  });

  if (cannonBetTitleEl) {
    cannonBetTitleEl.textContent = isBot
      ? '💣 Kanon 3D mot Robot-kaptein'
      : isCounter
        ? `⇄ Foreslå ny innsats til ${cannonBetContext.oppName}`
        : cannonBetContext.oppName
          ? `💣 Utfordre ${cannonBetContext.oppName}!`
          : '💣 Kanon 3D – velg spiller!';
  }
  if (cannonBetSubtitleEl) {
    cannonBetSubtitleEl.textContent = isBot
      ? 'Roboten matcher innsatsen din i potten. Vinneren tar hele potten!'
      : 'Motstanderen må godkjenne myntene i potten før duellen starter!';
  }

  const missingOpponent = !isBot && !cannonBetContext.oppId;
  const tooHighBalance = bet > balance;
  const tooHighBotCap = isBot && bet > botMax;
  if (cannonBetErrorEl) {
    if (tooHighBalance) {
      cannonBetErrorEl.hidden = false;
      cannonBetErrorEl.textContent = `Du har bare ${balance} mynter – velg en lavere innsats.`;
    } else if (tooHighBotCap) {
      cannonBetErrorEl.hidden = false;
      cannonBetErrorEl.textContent = `Maks ${botMax} mynter mot Robot-kapteinen på Nivå ${level}! Velg 👥 Andre spillere for å satse høyere.`;
    } else if (missingOpponent) {
      cannonBetErrorEl.hidden = false;
      cannonBetErrorEl.textContent = 'Velg en spiller over for å sende utfordring (eller bytt til Robot-kaptein).';
    } else {
      cannonBetErrorEl.hidden = true;
    }
  }
  if (cannonBetConfirmBtn) {
    cannonBetConfirmBtn.disabled = tooHighBalance || tooHighBotCap || missingOpponent;
    if (isBot) {
      cannonBetConfirmBtn.textContent = bet > 0 ? `⚔️ Legg ${bet} 🪙 & spill!` : '🤖 Spill gratis!';
    } else if (isCounter) {
      cannonBetConfirmBtn.textContent = bet > 0 ? `⇄ Foreslå ${bet} 🪙 hver` : '⇄ Foreslå gratis duell';
    } else {
      cannonBetConfirmBtn.textContent = bet > 0 ? `📨 Utfordre (${bet} 🪙 hver)` : '📨 Utfordre (Gratis)';
    }
  }
}

function openCannonBetModal({ mode = 'bot', oppId = null, oppName = 'Robot-kaptein', defaultBet = 10, isCounterOffer = false } = {}) {
  if (arcadeOpen) closeArcade();
  if (playersModalOpen) closePlayersModal();
  if (friendsModalOpen) closeFriendsModal();
  if (menuOpen) closeMenuModal();
  if (gearShopOpen) closeGearShop();
  if (activeRealm === 'mall') closeMall3D();
  if (chatOpen) closeChat();
  fishing.cancel();

  const balance = Math.max(0, Math.floor(Number(state.player.coins ?? 0)));
  const botMax = getBotMaxBet(state.player.level ?? 1);
  const startCap = mode === 'bot' ? Math.min(balance, botMax) : balance;
  const startBet = Math.min(startCap, Math.max(0, Math.floor(defaultBet)));
  cannonBetContext = {
    mode,
    oppId: mode === 'bot' ? null : oppId,
    oppName: mode === 'bot' ? 'Robot-kaptein' : oppName,
    isCounterOffer,
  };
  if (cannonBetInputEl) {
    cannonBetInputEl.value = String(startBet);
  }
  renderCannonOpponentPicker();
  updateCannonBetModalUI();
  cannonBetOpen = true;
  if (cannonBetModalEl) {
    cannonBetModalEl.hidden = false;
    focusFirstInModal(cannonBetModalEl, cannonBetConfirmBtn);
  }
  audio.playSfx('click');
}

function closeCannonBetModal() {
  cannonBetOpen = false;
  cannonBetContext = null;
  if (cannonBetModalEl) cannonBetModalEl.hidden = true;
}

function startCannonDuel({ mode = 'bot', oppId = null, oppName = 'Robot-kaptein', bet = 0, duelId = null } = {}) {
  if (arcadeOpen) closeArcade();
  if (playersModalOpen) closePlayersModal();
  if (friendsModalOpen) closeFriendsModal();
  if (menuOpen) closeMenuModal();
  if (gearShopOpen) closeGearShop();
  if (activeRealm === 'mall') closeMall3D();
  if (chatOpen) closeChat();
  if (cannonBetOpen) closeCannonBetModal();
  fishing.cancel();

  cannonMode = mode;
  cannonOpponentId = oppId;
  cannonOpponentName = oppName;
  cannonActiveBet = Math.max(0, Math.floor(Number(bet || 0)));
  cannonActiveDuelId = duelId;
  if (cannonHudPotEl) {
    if (cannonActiveBet > 0) {
      cannonHudPotEl.hidden = false;
      cannonHudPotEl.textContent = `🏆 Pott: ${cannonActiveBet * 2} 🪙`;
    } else {
      cannonHudPotEl.hidden = true;
    }
  }
  activeRealm = 'cannon';
  roundActive = true;
  pressedKeys.clear();
  updateMovement();
  cannonOverlayEl.hidden = false;
  audio.setMusicMode('action');
  cannonGame.start({
    mode,
    myName: sanitizeDisplayName(state.player.displayName, 'Deg'),
    oppName,
    appearance: state.player.appearance,
  });
  setStatus(
    cannonActiveBet > 0
      ? `💣 Kanon 3D mot ${oppName}! 🏆 Pott: ${cannonActiveBet * 2} mynter · ← → flytt · Space skyt!`
      : mode === 'multiplayer'
        ? `💣 Live Kanon 3D mot ${oppName}! ← → flytt (10 plasser) · Space skyt!`
        : '💣 Kanon 3D mot Robot-kapteinen! ← → flytt · Space skyt!'
  );
}

function closeCannonDuel(notifyOpponent = true) {
  if (notifyOpponent && cannonMode === 'multiplayer' && cannonOpponentId) {
    broadcastCannonEvent({
      kind: 'quit',
      targetPlayerId: cannonOpponentId,
      duelId: cannonActiveDuelId,
    });
  }
  cannonGame.stop();
  cannonOverlayEl.hidden = true;
  if (cannonHudPotEl) cannonHudPotEl.hidden = true;
  if (activeRealm === 'cannon') activeRealm = null;
  roundActive = false;
  cannonOpponentId = null;
  cannonActiveBet = 0;
  cannonActiveDuelId = null;
  lastZoneText = '';
  audio.setMusicMode('adventure');
  if (notifyOpponent) {
    setStatus(
      nearCannonPortal
        ? '💣 Kanon-portalen! Trykk Enter eller Space for å starte Kanon 3D-duell!'
        : 'Tilbake i byen!'
    );
  }
}

function challengePlayerToCannon(targetId, targetName) {
  if (!targetId) return;
  openCannonBetModal({
    mode: 'multiplayer',
    oppId: targetId,
    oppName: sanitizeDisplayName(targetName, 'Spiller'),
    defaultBet: 25,
    isCounterOffer: false,
  });
}

function sendCannonChallenge(targetId, targetName, bet, isCounter = false) {
  const cleanBet = sanitizeCannonBet(bet);
  const duelId = `cd-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  pendingOutgoingChallenge = {
    duelId,
    oppId: targetId,
    oppName: targetName,
    bet: cleanBet,
  };
  broadcastCannonEvent({
    kind: 'invite',
    targetPlayerId: targetId,
    duelId,
    bet: cleanBet,
    isCounter,
    fromName: sanitizeDisplayName(state.player.displayName, 'Spiller'),
  });
  audio.playSfx('coin');
  setStatus(
    cleanBet > 0
      ? `💣 Utfordret ${targetName} (${cleanBet} 🪙 hver · pott ${cleanBet * 2} 🪙)! Venter på godkjenning...`
      : `💣 Utfordret ${targetName} til gratis Kanon 3D-duell! Venter på svar...`
  );
}

async function handleCannonNetworkEvent(ev) {
  if (!ev || !ev.kind) return;
  if (ev.kind === 'invite') {
    if (activeRealm === 'cannon' || activeRealm === 'slide' || activeRealm === 'loot') return;
    const bet = sanitizeCannonBet(ev.bet);
    const pot = bet * 2;
    const balance = Math.max(0, Math.floor(Number(state.player.coins ?? 0)));
    const canAfford = balance >= bet;
    pendingCannonInvite = { ...ev, bet };
    const challenger = sanitizeDisplayName(ev.fromName, 'En spiller');
    if (cannonInviteTitleEl) {
      cannonInviteTitleEl.textContent = ev.isCounter
        ? `⇄ ${challenger} foreslår ny sum!`
        : `💣 ${challenger} utfordrer deg!`;
    }
    if (cannonInviteTextEl) {
      cannonInviteTextEl.textContent =
        bet > 0
          ? `${challenger} vil legge ${bet} mynter i potten. Godkjenn summen for å starte 3D-duellen!`
          : `Gratis 10-baners Kanon 3D-duell mot ${challenger}! Vinneren får +35 mynter og +45 XP.`;
    }
    if (cannonInvitePotBoxEl) {
      cannonInvitePotBoxEl.hidden = bet <= 0;
      if (cannonInviteEachEl) cannonInviteEachEl.textContent = String(bet);
      if (cannonInvitePotEl) cannonInvitePotEl.textContent = String(pot);
    }
    if (cannonInviteErrorEl) {
      cannonInviteErrorEl.hidden = canAfford;
      if (!canAfford) {
        cannonInviteErrorEl.textContent = `Du har bare ${balance} mynter – foreslå en lavere sum eller avslå!`;
      }
    }
    if (cannonInviteAcceptBtn) {
      cannonInviteAcceptBtn.disabled = !canAfford;
      cannonInviteAcceptBtn.textContent = bet > 0 ? `✅ Godkjenn ${bet} 🪙 & spill!` : '✅ Spill gratis!';
    }
    cannonInviteOpen = true;
    cannonInviteModalEl.hidden = false;
    audio.playSfx('coin');
    focusFirstInModal(cannonInviteModalEl, canAfford ? cannonInviteAcceptBtn : cannonInviteCounterBtn);
    return;
  }
  if (ev.kind === 'decline') {
    if (pendingOutgoingChallenge && (!ev.duelId || ev.duelId === pendingOutgoingChallenge.duelId)) {
      const oppName = sanitizeDisplayName(ev.fromName, pendingOutgoingChallenge.oppName);
      pendingOutgoingChallenge = null;
      setStatus(`${oppName} avslo Kanon 3D-utfordringen.`);
    }
    return;
  }
  if (ev.kind === 'cancel') {
    if (activeRealm === 'cannon' && cannonMode === 'multiplayer' && (!ev.duelId || ev.duelId === cannonActiveDuelId)) {
      const refund = cannonActiveBet;
      if (refund > 0) {
        state.player.coins = (state.player.coins ?? 0) + refund;
        render();
        await savePlayer(state.player);
      }
      closeCannonDuel(false);
      setStatus(ev.reason || 'Duellen ble avbrutt – innsatsen ble tilbakebetalt.');
    }
    return;
  }
  if (ev.kind === 'accept') {
    const oppName = sanitizeDisplayName(ev.fromName, 'Spiller');
    const approvedBet = sanitizeCannonBet(ev.bet);
    const pending = pendingOutgoingChallenge;
    if (!pending || (ev.duelId && pending.duelId !== ev.duelId) || pending.bet !== approvedBet) {
      broadcastCannonEvent({
        kind: 'cancel',
        targetPlayerId: ev.fromPlayerId,
        duelId: ev.duelId,
        reason: 'Innsatsen stemte ikke overens – ingen mynter ble trukket.',
      });
      return;
    }
    if ((state.player.coins ?? 0) < approvedBet) {
      pendingOutgoingChallenge = null;
      broadcastCannonEvent({
        kind: 'cancel',
        targetPlayerId: ev.fromPlayerId,
        duelId: ev.duelId,
        reason: 'Motstanderen hadde ikke nok mynter lenger – innsatsen ble tilbakebetalt.',
      });
      setStatus('Du hadde ikke nok mynter til å starte Kanon-duellen!');
      return;
    }
    pendingOutgoingChallenge = null;
    if (approvedBet > 0) {
      state.player.coins = (state.player.coins ?? 0) - approvedBet;
      render();
      await savePlayer(state.player);
    }
    startCannonDuel({
      mode: 'multiplayer',
      oppId: ev.fromPlayerId,
      oppName,
      bet: approvedBet,
      duelId: pending.duelId,
    });
    return;
  }
  if (activeRealm !== 'cannon' || cannonMode !== 'multiplayer') return;
  if (ev.fromPlayerId !== cannonOpponentId) return;
  if (ev.kind === 'move') {
    if (Number.isFinite(Number(ev.x))) cannonGame.setOpponentX(ev.x);
    else cannonGame.setOpponentLane(ev.lane);
  } else if (ev.kind === 'fire') {
    audio.playSfx('splash');
    if (Number.isFinite(Number(ev.x))) cannonGame.fireOpponentAtX(ev.x);
    else cannonGame.fireOpponent(ev.lane);
  } else if (ev.kind === 'hit') cannonGame.applyRemoteHitOnOpponent(ev.hp);
  else if (ev.kind === 'obs') cannonGame.applyRemoteObstacleState(ev.obsId, ev.hp);
  else if (ev.kind === 'quit') {
    const pot = cannonActiveBet * 2;
    const stayedOpp = cannonOpponentName;
    if (pot > 0) {
      state.player.coins = (state.player.coins ?? 0) + pot;
      render();
      await savePlayer(state.player);
      closeCannonDuel(false);
      launchConfetti();
      audio.playSfx('upgrade');
      openQuestNotice({
        icon: '🏆',
        title: `Vant potten på ${pot} 🪙!`,
        text: `${stayedOpp} forlot duellen – du tar hele potten!`,
        reward: `+${pot} mynter!`,
        isComplete: true,
      });
    } else {
      closeCannonDuel(false);
      setStatus(`${stayedOpp} forlot Kanon-duellen.`);
    }
  }
}

function switchArcadeTab(tab) {
  arcadeTab = tab;
  arcadeTabMemoryBtn.classList.toggle('is-active', tab === 'memory');
  arcadeTabReactionBtn.classList.toggle('is-active', tab === 'reaction');
  arcadeTabStarsBtn.classList.toggle('is-active', tab === 'stars');
  if (arcadeTabCannonBtn) arcadeTabCannonBtn.classList.toggle('is-active', tab === 'cannon');
  arcadeMemoryViewEl.hidden = tab !== 'memory';
  arcadeReactionViewEl.hidden = tab !== 'reaction';
  arcadeStarsViewEl.hidden = tab !== 'stars';
  if (arcadeCannonViewEl) arcadeCannonViewEl.hidden = tab !== 'cannon';
  if (tab === 'memory' && memoryDeck.length === 0) initMemoryGame();
  if (tab === 'stars' && starsGridEl.children.length === 0) renderStarsGrid();
  if (tab === 'cannon') arcadeResultEl.textContent = '10 baner i 3D – skyt ned motstanderen!';
  else if (tab === 'reaction') arcadeResultEl.textContent = 'Trykk så fort boksen blir grønn!';
  else if (tab === 'stars') arcadeResultEl.textContent = 'Treff så mange stjerner du klarer!';
  else if (tab === 'memory') arcadeResultEl.textContent = 'Finn alle 4 parene!';
}

function initMemoryGame() {
  memoryDeck = createMemoryDeck();
  memoryFlipped = [];
  memoryLock = false;
  memoryMoves = 0;
  memoryPairs = 0;
  arcadeResultEl.textContent = 'Finn alle 4 parene!';
  renderMemoryGrid();
}

function renderMemoryGrid() {
  memoryMovesEl.textContent = String(memoryMoves);
  memoryPairsEl.textContent = `${memoryPairs} / 4`;
  memoryGridEl.innerHTML = '';

  memoryDeck.forEach((card, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'memory-card';
    if (card.matched) {
      btn.classList.add('is-matched');
      btn.textContent = card.icon;
      btn.disabled = true;
    } else if (card.flipped) {
      btn.classList.add('is-open');
      btn.textContent = card.icon;
    } else {
      btn.textContent = '?';
    }
    btn.addEventListener('click', () => handleMemoryFlip(idx));
    memoryGridEl.appendChild(btn);
  });
}

async function handleMemoryFlip(idx) {
  if (memoryLock) return;
  const card = memoryDeck[idx];
  if (!card || card.flipped || card.matched) return;
  card.flipped = true;
  memoryFlipped.push(idx);
  audio.playSfx('click');
  renderMemoryGrid();

  if (memoryFlipped.length === 2) {
    memoryMoves += 1;
    const [i1, i2] = memoryFlipped;
    const c1 = memoryDeck[i1];
    const c2 = memoryDeck[i2];
    if (c1.icon === c2.icon) {
      c1.matched = true;
      c2.matched = true;
      memoryPairs += 1;
      memoryFlipped = [];
      audio.playSfx('coin');
      renderMemoryGrid();
      if (memoryPairs === 4) {
        const reward = getMemoryReward(memoryMoves);
        state.player.coins = (state.player.coins ?? 0) + reward.coins;
        grantXp(reward.xp, true);
        audio.playSfx('upgrade');
        launchConfetti();
        arcadeResultEl.textContent = reward.perfect
          ? `Perfekt (${memoryMoves} trekk)! +${reward.coins} mynter & +${reward.xp} XP!`
          : `Vunnet på ${memoryMoves} trekk! +${reward.coins} mynter & +${reward.xp} XP!`;
        render();
        await savePlayer(state.player);
      }
    } else {
      memoryLock = true;
      setTimeout(() => {
        c1.flipped = false;
        c2.flipped = false;
        memoryFlipped = [];
        memoryLock = false;
        renderMemoryGrid();
      }, 650);
    }
  }
}

function resetReactionGame() {
  if (reactionTimer) {
    clearTimeout(reactionTimer);
    reactionTimer = null;
  }
  reactionState = 'idle';
  reactionPadEl.className = 'reaction-pad';
  reactionPadEl.textContent = 'Trykk her for å starte!';
}

async function handleReactionClick() {
  if (reactionState === 'idle') {
    reactionState = 'wait';
    reactionPadEl.className = 'reaction-pad is-wait';
    reactionPadEl.textContent = 'VENT...';
    arcadeResultEl.textContent = 'Ikke trykk ennå!';
    const delay = 1400 + Math.random() * 2400;
    reactionTimer = setTimeout(() => {
      reactionTimer = null;
      reactionState = 'go';
      reactionStartAt = performance.now();
      reactionPadEl.className = 'reaction-pad is-go';
      reactionPadEl.textContent = 'TRYKK NÅ!';
      audio.playSfx('coin');
    }, delay);
    return;
  }

  if (reactionState === 'wait') {
    resetReactionGame();
    arcadeResultEl.textContent = 'For tidlig! Prøv igjen.';
    return;
  }

  if (reactionState === 'go') {
    const ms = Math.round(performance.now() - reactionStartAt);
    const reward = getReactionReward(ms);
    resetReactionGame();
    state.player.coins = (state.player.coins ?? 0) + reward.coins;
    grantXp(reward.xp, true);
    audio.playSfx('upgrade');
    reactionBestEl.textContent = `Siste tid: ${ms} ms (${reward.label})`;
    arcadeResultEl.textContent = `${ms} ms! ${reward.label} +${reward.coins} mynter & +${reward.xp} XP!`;
    render();
    await savePlayer(state.player);
  }
}

function renderStarsGrid() {
  starsGridEl.innerHTML = '';
  for (let i = 0; i < 12; i += 1) {
    const cell = document.createElement('button');
    cell.type = 'button';
    const isStar = starsActive && i === starsActiveIndex;
    cell.className = isStar ? 'star-cell is-star' : 'star-cell';
    cell.textContent = isStar ? '⭐' : '·';
    cell.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      if (!starsActive || i !== starsActiveIndex) return;
      starsHits += 1;
      starsScoreEl.textContent = String(starsHits);
      audio.playSfx('collect');
      moveStarTarget();
    });
    starsGridEl.appendChild(cell);
  }
}

function moveStarTarget() {
  let next = Math.floor(Math.random() * 12);
  if (next === starsActiveIndex) next = (next + 1) % 12;
  starsActiveIndex = next;
  renderStarsGrid();
}

function stopStarsGame() {
  starsActive = false;
  starsActiveIndex = -1;
  if (starsTimer) {
    clearInterval(starsTimer);
    starsTimer = null;
  }
  starsStartBtn.disabled = false;
  renderStarsGrid();
}

function startStarsGame() {
  if (starsActive) return;
  starsActive = true;
  starsTimeLeft = 15;
  starsHits = 0;
  starsTimeEl.textContent = '15';
  starsScoreEl.textContent = '0';
  starsStartBtn.disabled = true;
  arcadeResultEl.textContent = 'Treff så mange stjerner du klarer!';
  moveStarTarget();

  starsTimer = setInterval(async () => {
    starsTimeLeft -= 1;
    starsTimeEl.textContent = String(Math.max(0, starsTimeLeft));
    if (starsTimeLeft <= 0) {
      stopStarsGame();
      const reward = getStarCatchReward(starsHits);
      if (reward.coins > 0) {
        state.player.coins = (state.player.coins ?? 0) + reward.coins;
        grantXp(reward.xp, true);
        audio.playSfx('upgrade');
        render();
        await savePlayer(state.player);
      }
      arcadeResultEl.textContent = `Ferdig! ${reward.hits} treff → +${reward.coins} mynter & +${reward.xp} XP!`;
    }
  }, 1000);
}

function openArcade() {
  if (activeRealm) return;
  if (menuOpen) closeMenuModal();
  if (questsOpen) closeQuestsModal();
  if (characterOpen) closeCharacterModal();
  if (decorOpen) closeDecorModal();
  if (marketOpen) closeMarket();
  if (gearShopOpen) closeGearShop();
  if (casinoOpen) closeCasino();
  if (npcOpen) closeNpcModal();
  if (chatOpen) closeChat();

  arcadeOpen = true;
  pressedKeys.clear();
  updateMovement();
  arcadeModalEl.hidden = false;
  switchArcadeTab(arcadeTab);
  audio.playSfx('click');
  focusFirstInModal(arcadeModalEl, closeArcadeBtn);
}

function closeArcade() {
  arcadeOpen = false;
  arcadeModalEl.hidden = true;
  resetReactionGame();
  stopStarsGame();
}

// --- Administrator-panel (kun tilgjengelig for verifisert skeie5@hotmail.com!) ---
const ADMIN_EMAIL = 'skeie5@hotmail.com';
function isAdminUser() {
  const user = getAuthUser();
  if (!user || !user.email) return false;
  if (String(user.email).trim().toLowerCase() !== ADMIN_EMAIL) return false;
  return Boolean(user.email_confirmed_at || user.confirmed_at);
}
function syncAdminButtonVisibility() {
  if (!menuAdminBtn) return;
  menuAdminBtn.hidden = !isAdminUser();
}
function formatClock(iso) {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleString('no-NO', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  } catch {
    return iso;
  }
}

const AGE_GROUP_LABELS = {
  ukjent: 'Ikke valgt',
  under13: '👶 Under 13',
  '13-17': '🧒 13–17',
  '18-24': '18–24',
  '25-34': '25–34',
  '35-49': '35–49',
  '50+': '50+',
};

let cachedCountryPref = null;
let cachedCountryValue = 'Norge';
function detectRoughCountry() {
  const pref = state.player.countryPref || 'auto';
  if (pref === cachedCountryPref) return cachedCountryValue;
  cachedCountryPref = pref;
  if (pref && pref !== 'auto') {
    cachedCountryValue = pref;
    return cachedCountryValue;
  }
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    if (tz.includes('Oslo')) { cachedCountryValue = 'Norge'; return cachedCountryValue; }
    if (tz.includes('Stockholm')) { cachedCountryValue = 'Sverige'; return cachedCountryValue; }
    if (tz.includes('Copenhagen')) { cachedCountryValue = 'Danmark'; return cachedCountryValue; }
    if (tz.includes('London')) { cachedCountryValue = 'Storbritannia'; return cachedCountryValue; }
    if (tz.includes('Berlin')) { cachedCountryValue = 'Tyskland'; return cachedCountryValue; }
    if (tz.includes('America/')) { cachedCountryValue = 'USA'; return cachedCountryValue; }
  } catch {
    // Fallback til språk
  }
  const lang = String(navigator.language || '').toLowerCase();
  if (lang.startsWith('nb') || lang.startsWith('nn') || lang.startsWith('no')) cachedCountryValue = 'Norge';
  else if (lang.startsWith('sv')) cachedCountryValue = 'Sverige';
  else if (lang.startsWith('da')) cachedCountryValue = 'Danmark';
  else if (lang.startsWith('de')) cachedCountryValue = 'Tyskland';
  else if (lang.startsWith('en-gb')) cachedCountryValue = 'Storbritannia';
  else if (lang.startsWith('en-us')) cachedCountryValue = 'USA';
  else cachedCountryValue = 'Annet';
  return cachedCountryValue;
}

function getAgeGroupLabel(code) {
  return AGE_GROUP_LABELS[code] || AGE_GROUP_LABELS.ukjent;
}

function recordLocalAndRemoteAdminStats() {
  if (!isAdminUser()) return;
  const now = Date.now();
  if (now - lastAdminRecordAt < 4000) return;
  lastAdminRecordAt = now;

  const meLoc = describePlayerLocation({
    inMinigame: Boolean(activeRealm),
    realm: activeRealm,
    districtId: activeRealm === 'loot' ? selectedDistrictId : null,
    isOnProperty,
    zoneId: lastZoneId,
  });
  recordAdminPlayerSeen({
    playerId: sessionPlayerId,
    displayName: sanitizeDisplayName(state.player.displayName, 'Gjest'),
    serverRoom: state.player.serverRoom || 'no-1',
    country: detectRoughCountry(),
    ageGroup: state.player.ageGroup || 'ukjent',
    locationLabel: meLoc,
    level: state.player.level ?? 1,
    cabinLevel: getCabin().level,
    decor: getPropertyDecor(),
    coins: state.player.coins ?? 0,
  });

  for (const rp of remotePlayersList) {
    recordAdminPlayerSeen({
      playerId: rp.playerId,
      displayName: sanitizeDisplayName(rp.displayName, 'Spiller'),
      serverRoom: state.player.serverRoom || 'no-1',
      country: rp.country || 'Ukjent',
      ageGroup: rp.ageGroup || 'ukjent',
      locationLabel: describePlayerLocation(rp),
      level: rp.level ?? 1,
      cabinLevel: rp.cabinLevel ?? 1,
      coins: rp.coins ?? 0,
    });
  }
}

function renderAdminPanel() {
  recordLocalAndRemoteAdminStats();
  const entries = getAdminLog();
  const query = String(adminSearchEl?.value || '').trim().toLowerCase();
  const onlineIds = new Set([sessionPlayerId, ...remotePlayersList.map((p) => p.playerId)]);
  const highestLevel = entries.reduce((max, e) => Math.max(max, e.level ?? 1), 1);

  adminStatsEl.innerHTML = '';
  for (const [val, label] of [
    [String(onlineIds.size), 'Online nå'],
    [String(entries.length), 'Registrerte økter'],
    [`Nivå ${highestLevel}`, 'Høyeste nivå'],
    [`+${getHouseProfit()}`, 'Kasino profitt'],
  ]) {
    const box = document.createElement('div');
    box.className = 'admin-stat-box';
    const s = document.createElement('strong');
    s.textContent = val;
    const sp = document.createElement('span');
    sp.textContent = label;
    box.append(s, sp);
    adminStatsEl.appendChild(box);
  }

  // Reklame- og målgruppeoversikt (aldersgrupper + land/lokasjon)
  if (adminAudienceEl) {
    adminAudienceEl.innerHTML = '';
    const total = Math.max(1, entries.length);
    const ageCounts = {};
    const countryCounts = {};
    for (const e of entries) {
      const ag = e.ageGroup || 'ukjent';
      ageCounts[ag] = (ageCounts[ag] || 0) + 1;
      const co = e.country || 'Ukjent';
      countryCounts[co] = (countryCounts[co] || 0) + 1;
    }

    const buildAudienceCard = (titleText, countsObj, labelFn, markKids = false) => {
      const box = document.createElement('div');
      box.className = 'admin-audience-box';
      const h3 = document.createElement('h3');
      h3.textContent = titleText;
      box.appendChild(h3);

      const sorted = Object.entries(countsObj).sort((a, b) => b[1] - a[1]);
      if (sorted.length === 0) {
        const empty = document.createElement('div');
        empty.textContent = 'Ingen data ennå';
        box.appendChild(empty);
      } else {
        for (const [key, count] of sorted) {
          const pct = Math.round((count / total) * 100);
          const row = document.createElement('div');
          row.className = 'admin-bar-row';
          const lbl = document.createElement('span');
          lbl.textContent = labelFn(key);
          lbl.style.minWidth = '86px';
          const track = document.createElement('div');
          track.className = 'admin-bar-track';
          const fill = document.createElement('div');
          fill.className =
            markKids && (key === 'under13' || key === '13-17')
              ? 'admin-bar-fill is-kids'
              : 'admin-bar-fill';
          fill.style.width = `${Math.max(6, pct)}%`;
          track.appendChild(fill);
          const val = document.createElement('strong');
          val.textContent = `${count} (${pct}%)`;
          row.append(lbl, track, val);
          box.appendChild(row);
        }
      }
      return box;
    };

    adminAudienceEl.append(
      buildAudienceCard('🎯 Aldersgrupper (grønn = barnetrygg reklame)', ageCounts, getAgeGroupLabel, true),
      buildAudienceCard('🌍 Land / lokasjon', countryCounts, (k) => k, false)
    );
  }

  const filtered = entries.filter((e) => {
    if (!query) return true;
    return `${e.displayName} ${e.serverRoom} ${e.locationLabel} ${e.playerId}`
      .toLowerCase()
      .includes(query);
  });

  adminTableWrapEl.innerHTML = '';
  if (filtered.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'trade-detail';
    empty.textContent = 'Ingen spillere matcher søket ennå.';
    adminTableWrapEl.appendChild(empty);
    return;
  }

  for (const e of filtered) {
    const isOnline = onlineIds.has(e.playerId);
    const row = document.createElement('div');
    row.className = isOnline ? 'admin-row is-online' : 'admin-row';

    const top = document.createElement('div');
    top.className = 'admin-row-top';
    const nameEl = document.createElement('span');
    nameEl.textContent = `${isOnline ? '🟢' : '⚪'} ${e.displayName} · ${e.serverRoom}`;
    const lvlEl = document.createElement('span');
    lvlEl.textContent = `lvl ${e.level ?? 1} · 🪙 ${e.coins ?? 0} · Bolig ${e.cabinLevel ?? 1}`;
    top.append(nameEl, lvlEl);

    const meta1 = document.createElement('div');
    meta1.className = 'admin-row-meta';
    meta1.textContent = `🌍 ${e.country || 'Ukjent'} · 🎂 ${getAgeGroupLabel(e.ageGroup)} · Sted: ${e.locationLabel || '—'}`;

    const meta2 = document.createElement('div');
    meta2.className = 'admin-row-meta';
    meta2.textContent = `Først sett: ${formatClock(e.firstSeenAt)} · Sist sett: ${formatClock(e.lastSeenAt)} · IP: ${e.ipNote || 'Krever server/backend'}`;

    row.append(top, meta1, meta2);
    adminTableWrapEl.appendChild(row);
  }
}

function openAdminPanel() {
  if (!isAdminUser()) {
    setStatus('🔒 Admin-panelet er bare tilgjengelig for administrator.');
    return;
  }
  if (menuOpen) closeMenuModal();
  if (questsOpen) closeQuestsModal();
  if (characterOpen) closeCharacterModal();
  if (decorOpen) closeDecorModal();
  if (marketOpen) closeMarket();
  if (gearShopOpen) closeGearShop();
  if (casinoOpen) closeCasino();
  if (arcadeOpen) closeArcade();
  if (playersModalOpen) closePlayersModal();
  if (npcOpen) closeNpcModal();
  if (chatOpen) closeChat();

  adminOpen = true;
  pressedKeys.clear();
  updateMovement();
  adminModalEl.hidden = false;
  renderAdminPanel();
  renderAdminProposals();
  audio.playSfx('click');
  focusFirstInModal(adminModalEl, closeAdminBtn);
}

// --- Rådhuset: Spillerforslag & avstemning ---
function getProposalPlayerId() {
  const user = getAuthUser();
  return user?.id || sessionPlayerId;
}

function checkProposalNotifications(list) {
  const pid = getProposalPlayerId();
  const pending = getPendingProposalNotifications(list, pid);
  if (pending.length === 0) return;
  const first = pending[0];
  const p = first.proposal;
  markProposalNotified(p.id, p.status);
  if (p.status === 'approved') {
    launchConfetti();
    audio.playSfx('upgrade');
    setTimeout(() => audio.playSfx('chest'), 180);
    openQuestNotice({
      icon: '🏛️',
      title: 'Forslag godkjent! 🎉',
      text: first.isAuthor
        ? `Forslaget ditt «${p.title}» ble godkjent av administrator!${p.adminNote ? `\nKommentar: ${p.adminNote}` : ''}`
        : `Forslaget «${p.title}» som du stemte på ble godkjent av administrator!${p.adminNote ? `\nKommentar: ${p.adminNote}` : ''}`,
      reward: `✅ Godkjent · ${p.votes.length} stemmer`,
      isComplete: true,
    });
  } else if (p.status === 'rejected' && first.isAuthor) {
    openQuestNotice({
      icon: '🏛️',
      title: 'Svar på forslaget ditt',
      text: `Forslaget «${p.title}» ble avslått denne gangen.${p.adminNote ? `\nGrunn: ${p.adminNote}` : ''}`,
      reward: 'Takk for at du deler ideer!',
      isComplete: false,
    });
  }
}

function formatShortDate(ts) {
  if (!ts) return '';
  try {
    return new Date(ts).toLocaleDateString('nb-NO', { day: '2-digit', month: '2-digit' });
  } catch {
    return '';
  }
}

function renderTownHallProposals() {
  if (!townhallListEl) return;
  const list = proposalsCache.length ? proposalsCache : getLocalProposals();
  proposalsCache = list;
  const pid = getProposalPlayerId();

  // Oppdater innsendingsskjema ut fra Nivå 5+ og 1 forslag/uke
  const level = Number(state.player.level ?? 1);
  const cooldownMs = getWeeklyCooldownMs(list, pid);
  if (townhallLockMsgEl && townhallFormEl) {
    if (level < MIN_PROPOSAL_LEVEL) {
      townhallLockMsgEl.hidden = false;
      townhallLockMsgEl.textContent = `🔒 Du må være Nivå ${MIN_PROPOSAL_LEVEL} eller høyere for å legge inn forslag (du er Nivå ${level}). Du kan fortsatt stemme på alle forslagene under!`;
      townhallFormEl.hidden = true;
    } else if (cooldownMs > 0) {
      townhallLockMsgEl.hidden = false;
      townhallLockMsgEl.textContent = `⏳ Du har allerede sendt inn 1 forslag denne uken. Neste forslag kan sendes om ${formatProposalCooldown(cooldownMs)}!`;
      townhallFormEl.hidden = true;
    } else {
      townhallLockMsgEl.hidden = true;
      townhallFormEl.hidden = false;
    }
  }

  const openCount = list.filter((p) => p.status === 'open').length;
  const approvedCount = list.filter((p) => p.status === 'approved').length;
  const rejectedCount = list.filter((p) => p.status === 'rejected').length;
  if (thCountOpenEl) thCountOpenEl.textContent = String(openCount);
  if (thCountApprovedEl) thCountApprovedEl.textContent = String(approvedCount);
  if (thCountRejectedEl) thCountRejectedEl.textContent = String(rejectedCount);

  if (townhallTabOpenBtn) townhallTabOpenBtn.classList.toggle('is-active', townhallTab === 'open');
  if (townhallTabApprovedBtn) townhallTabApprovedBtn.classList.toggle('is-active', townhallTab === 'approved');
  if (townhallTabRejectedBtn) townhallTabRejectedBtn.classList.toggle('is-active', townhallTab === 'rejected');

  const filtered = list.filter((p) => p.status === townhallTab);
  townhallListEl.innerHTML = '';
  if (filtered.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'trade-detail';
    empty.textContent =
      townhallTab === 'open'
        ? 'Ingen åpne forslag ennå – bli den første til å sende inn!'
        : townhallTab === 'approved'
          ? 'Ingen godkjente forslag ennå.'
          : 'Ingen avslåtte forslag.';
    townhallListEl.appendChild(empty);
    return;
  }

  for (const p of filtered) {
    const card = document.createElement('div');
    card.className = `townhall-item is-${p.status}`;

    const top = document.createElement('div');
    top.className = 'townhall-item-top';
    const titleEl = document.createElement('div');
    titleEl.className = 'townhall-item-title';
    titleEl.textContent = p.title;

    const pill = document.createElement('span');
    pill.className = `townhall-status-pill is-${p.status}`;
    pill.textContent =
      p.status === 'approved' ? '✅ Godkjent' : p.status === 'rejected' ? '❌ Avslått' : '⏳ Åpen';
    top.append(titleEl, pill);

    const descEl = document.createElement('p');
    descEl.className = 'townhall-item-desc';
    descEl.textContent = p.description;

    card.append(top, descEl);

    if (p.adminNote) {
      const noteEl = document.createElement('div');
      noteEl.className = 'townhall-admin-note';
      noteEl.textContent = `🛡️ Admin: ${p.adminNote}`;
      card.appendChild(noteEl);
    }

    const footer = document.createElement('div');
    footer.className = 'townhall-item-footer';
    const meta = document.createElement('span');
    meta.className = 'townhall-item-meta';
    meta.textContent = `Av ${p.authorName} · ${formatShortDate(p.createdAt)}`;

    const voted = p.votes.includes(String(pid));
    const voteBtn = document.createElement('button');
    voteBtn.type = 'button';
    voteBtn.className = voted ? 'townhall-vote-btn is-voted' : 'townhall-vote-btn';
    voteBtn.disabled = p.status !== 'open';
    voteBtn.textContent = `${voted ? '✓' : '👍'} ${p.votes.length}`;
    voteBtn.title = p.status === 'open' ? (voted ? 'Fjern stemme' : 'Stem på forslaget') : 'Avstemning avsluttet';
    voteBtn.addEventListener('click', async () => {
      const res = await toggleProposalVote(p.id, pid);
      if (res) {
        proposalsCache = res.list;
        broadcastProposalEvent(res.proposal);
        audio.playSfx('click');
        renderTownHallProposals();
        if (adminOpen) renderAdminProposals();
      }
    });

    footer.append(meta, voteBtn);
    card.appendChild(footer);
    townhallListEl.appendChild(card);
  }
}

function renderAdminProposals() {
  if (!adminProposalsListEl) return;
  const list = proposalsCache.length ? proposalsCache : getLocalProposals();
  proposalsCache = list;
  adminProposalsListEl.innerHTML = '';

  if (list.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'trade-detail';
    empty.textContent = 'Ingen forslag i Rådhuset ennå.';
    adminProposalsListEl.appendChild(empty);
    return;
  }

  for (const p of list) {
    const card = document.createElement('div');
    card.className = `townhall-item is-${p.status}`;

    const top = document.createElement('div');
    top.className = 'townhall-item-top';
    const titleEl = document.createElement('div');
    titleEl.className = 'townhall-item-title';
    titleEl.textContent = `${p.title} (👍 ${p.votes.length})`;
    const pill = document.createElement('span');
    pill.className = `townhall-status-pill is-${p.status}`;
    pill.textContent = p.status === 'approved' ? '✅ Godkjent' : p.status === 'rejected' ? '❌ Avslått' : '⏳ Åpen';
    top.append(titleEl, pill);

    const descEl = document.createElement('p');
    descEl.className = 'townhall-item-desc';
    descEl.textContent = p.description;

    const meta = document.createElement('div');
    meta.className = 'townhall-item-meta';
    meta.textContent = `Innsendt av ${p.authorName} · ${formatShortDate(p.createdAt)}`;

    card.append(top, descEl, meta);

    if (p.status === 'open') {
      const actions = document.createElement('div');
      actions.className = 'townhall-admin-actions';
      const noteInput = document.createElement('input');
      noteInput.type = 'text';
      noteInput.maxLength = 120;
      noteInput.placeholder = 'Valgfri kommentar til spillerne...';

      const approveBtn = document.createElement('button');
      approveBtn.type = 'button';
      approveBtn.className = 'townhall-approve-btn';
      approveBtn.textContent = '✅ Godkjenn';
      approveBtn.addEventListener('click', async () => {
        if (!isAdminUser()) return;
        const res = await decideProposal(p.id, 'approved', noteInput.value, isAdminUser());
        if (res) {
          proposalsCache = res.list;
          broadcastProposalEvent(res.proposal);
          renderAdminProposals();
          if (townhallOpen) renderTownHallProposals();
          checkProposalNotifications(res.list);
        }
      });

      const rejectBtn = document.createElement('button');
      rejectBtn.type = 'button';
      rejectBtn.className = 'townhall-reject-btn';
      rejectBtn.textContent = '❌ Avslå';
      rejectBtn.addEventListener('click', async () => {
        if (!isAdminUser()) return;
        const res = await decideProposal(p.id, 'rejected', noteInput.value, isAdminUser());
        if (res) {
          proposalsCache = res.list;
          broadcastProposalEvent(res.proposal);
          renderAdminProposals();
          if (townhallOpen) renderTownHallProposals();
          checkProposalNotifications(res.list);
        }
      });

      actions.append(noteInput, approveBtn, rejectBtn);
      card.appendChild(actions);
    } else if (p.adminNote) {
      const noteEl = document.createElement('div');
      noteEl.className = 'townhall-admin-note';
      noteEl.textContent = `Kommentar: ${p.adminNote}`;
      card.appendChild(noteEl);
    }

    adminProposalsListEl.appendChild(card);
  }
}

async function openTownHall() {
  if (activeRealm) return;
  if (menuOpen) closeMenuModal();
  if (questsOpen) closeQuestsModal();
  if (characterOpen) closeCharacterModal();
  if (decorOpen) closeDecorModal();
  if (marketOpen) closeMarket();
  if (gearShopOpen) closeGearShop();
  if (casinoOpen) closeCasino();
  if (arcadeOpen) closeArcade();
  if (adminOpen) closeAdminPanel();
  if (playersModalOpen) closePlayersModal();
  if (npcOpen) closeNpcModal();
  if (chatOpen) closeChat();

  townhallOpen = true;
  pressedKeys.clear();
  updateMovement();
  if (townhallFeedbackEl) townhallFeedbackEl.hidden = true;
  townhallModalEl.hidden = false;
  proposalsCache = getLocalProposals();
  renderTownHallProposals();
  audio.playSfx('click');
  focusFirstInModal(townhallModalEl, closeTownhallBtn);

  const synced = await loadProposals();
  proposalsCache = synced;
  renderTownHallProposals();
  checkProposalNotifications(synced);
}

function closeTownHall() {
  townhallOpen = false;
  if (townhallModalEl) townhallModalEl.hidden = true;
}

async function initTownHallProposals() {
  subscribeProposals((list) => {
    proposalsCache = list;
    if (townhallOpen) renderTownHallProposals();
    if (adminOpen) renderAdminProposals();
    checkProposalNotifications(list);
  });
  const list = await loadProposals();
  proposalsCache = list;
  checkProposalNotifications(list);
}

function closeAdminPanel() {
  adminOpen = false;
  adminModalEl.hidden = true;
}

async function playCasinoRound() {
  if (casinoSpinning) return;
  const coins = state.player.coins ?? 0;
  if (coins < casinoBet) {
    casinoResultEl.className = 'casino-result is-loss';
    casinoResultEl.textContent = t('casinoNoCoinsMsg');
    return;
  }

  casinoSpinning = true;
  state.player.coins = coins - casinoBet;
  casinoResultEl.className = 'casino-result';
  casinoResultEl.textContent = casinoTab === 'slots' ? t('casinoSpinning') : t('casinoFlipping');
  audio.playSfx('click');
  render();

  if (casinoTab === 'slots') {
    const outcome = spinSlotMachine(casinoBet);
    slotReelEls.forEach((el) => el.classList.add('is-spinning'));
    const spinTimer = setInterval(() => {
      slotReelEls.forEach((el) => {
        if (el.classList.contains('is-spinning')) {
          el.textContent = SLOT_SYMBOLS[Math.floor(Math.random() * SLOT_SYMBOLS.length)];
        }
      });
    }, 75);

    const stopAt = [480, 800, 1120];
    stopAt.forEach((delay, idx) => {
      setTimeout(() => {
        slotReelEls[idx].classList.remove('is-spinning');
        slotReelEls[idx].textContent = outcome.reels[idx];
        audio.playSfx('click');
      }, delay);
    });

    setTimeout(async () => {
      clearInterval(spinTimer);
      state.player.coins = (state.player.coins ?? 0) + outcome.payout;
      state.player.casinoHouseProfit = getHouseProfit() - outcome.net;
      casinoSpinning = false;

      if (outcome.tier === 'mega' || outcome.tier === 'big') {
        casinoResultEl.className = 'casino-result is-win';
        casinoResultEl.textContent = `${outcome.message} (+${outcome.payout} mynter)`;
        launchConfetti();
        audio.playSfx('upgrade');
        setTimeout(() => audio.playSfx('chest'), 220);
      } else if (outcome.tier === 'win' || outcome.tier === 'push') {
        casinoResultEl.className = 'casino-result is-win';
        casinoResultEl.textContent = `${outcome.message} (+${outcome.payout} mynter)`;
        audio.playSfx('coin');
      } else {
        casinoResultEl.className = 'casino-result is-loss';
        casinoResultEl.textContent = `${outcome.message} (-${outcome.bet} mynter)`;
      }

      render();
      focusFirstInModal(casinoModalEl, casinoPlayBtn);
      await savePlayer(state.player);
    }, 1220);
    return;
  }

  // Myntkast (Krone / Mynt)
  const outcome = flipCasinoCoin(casinoBet, casinoGuess);
  casinoCoinFaceEl.classList.add('is-spinning');
  setTimeout(async () => {
    casinoCoinFaceEl.classList.remove('is-spinning');
    casinoCoinFaceEl.textContent = outcome.resultSide === 'heads' ? '👑' : '🪙';
    state.player.coins = (state.player.coins ?? 0) + outcome.payout;
    state.player.casinoHouseProfit = getHouseProfit() - outcome.net;
    casinoSpinning = false;

    if (outcome.won) {
      casinoResultEl.className = 'casino-result is-win';
      casinoResultEl.textContent = outcome.message;
      audio.playSfx('coin');
    } else {
      casinoResultEl.className = 'casino-result is-loss';
      casinoResultEl.textContent = `${outcome.message} (-${outcome.bet} mynter)`;
    }

    render();
    focusFirstInModal(casinoModalEl, casinoPlayBtn);
    await savePlayer(state.player);
  }, 760);
}

function renderMarketTrades() {
  marketTradesEl.innerHTML = '';

  for (const trade of MARKET_TRADES) {
    const row = document.createElement('div');
    row.className = trade.available ? 'trade-row' : 'trade-row is-future';

    const info = document.createElement('div');
    info.className = 'trade-info';

    const title = document.createElement('div');
    title.className = 'trade-title';
    title.textContent = trade.title;

    const detail = document.createElement('div');
    detail.className = 'trade-detail';
    detail.textContent = `${t('giveLabel')} ${formatResourceBundle(trade.give)} → ${t('getLabel')} ${formatResourceBundle(trade.receive)}`;

    info.append(title, detail);
    row.appendChild(info);

    if (trade.available) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = trade.isCoinBuy ? `Kjøp (${trade.give.coins} 🪙)` : t('tradeBtn');
      btn.disabled = !canAffordTrade(trade, state.inventory, state.player.coins ?? 0);
      btn.addEventListener('click', () => executeTrade(trade));
      row.appendChild(btn);
    } else {
      const badge = document.createElement('span');
      badge.className = 'trade-badge';
      badge.textContent = t('comingSoon');
      row.appendChild(badge);
    }

    marketTradesEl.appendChild(row);
  }
}

function openMarket() {
  if (activeRealm) return;
  marketOpen = true;
  pressedKeys.clear();
  updateMovement();
  marketModalEl.hidden = false;
  renderMarketTrades();
  focusFirstInModal(marketModalEl);
}

function closeMarket() {
  marketOpen = false;
  marketModalEl.hidden = true;
}

function ensureQuests() {
  if (!Array.isArray(state.player.quests) || state.player.quests.length === 0) {
    state.player.quests = createDefaultQuests();
  }
  return state.player.quests;
}

function grantXp(amount, deferPetOffer = false) {
  if (!amount || amount <= 0) return false;
  const petBonus = getActivePetBonus();
  const adjusted = Math.round(amount * petBonus.xpMultiplier);
  state.player.level = state.player.level ?? 1;
  state.player.xp = (state.player.xp ?? 0) + adjusted;

  let leveledUp = false;
  while (state.player.xp >= getXpForNextLevel(state.player.level)) {
    state.player.xp -= getXpForNextLevel(state.player.level);
    state.player.level += 1;
    leveledUp = true;
  }

  if (leveledUp) {
    const title = getTranslatedPlayerTitle(state.player.level);
    audio.playSfx('upgrade');
    const newlyUnlockedPet = PETS.find(
      (p) => p.id !== 'none' && p.requiredLevel === state.player.level && !ownsPet(p.id)
    );
    if (newlyUnlockedPet) {
      pendingPetOfferId = newlyUnlockedPet.id;
      setStatus(
        `Nivå ${state.player.level} (${title})! ${newlyUnlockedPet.icon} ${newlyUnlockedPet.name} er nå tilgjengelig – du kan kjøpe den for ${newlyUnlockedPet.priceCoins} mynter!`
      );
      if (!activeRealm && !deferPetOffer) {
        maybeShowPendingPetOffer();
      }
    } else {
      setStatus(t('msgLevelUp', { title, level: state.player.level }));
    }
  }
  // Lagre spillerens nivå og XP med én gang (så ingenting tapes ved oppdatering!)
  savePlayer(state.player);
  return leveledUp;
}

function trackQuestEvent(eventType, amount = 1) {
  const quests = ensureQuests();
  let changed = false;

  for (const q of quests) {
    const def = getQuestDefinition(q.id);
    if (!def || def.eventType !== eventType) continue;
    if (q.progress < def.target) {
      q.progress = Math.min(def.target, q.progress + amount);
      changed = true;
    }
  }

  if (changed) {
    render();
  }
}

async function claimQuestReward(questIndex) {
  const quests = ensureQuests();
  const q = quests[questIndex];
  const def = q ? getQuestDefinition(q.id) : null;
  if (!q || !def || q.progress < def.target) return;

  state.player.coins = (state.player.coins ?? 0) + def.rewardCoins;
  const leveledUp = grantXp(def.rewardXp);

  const activeIds = quests.map((item) => item.id);
  quests[questIndex] = pickReplacementQuest(activeIds);

  world.celebrateLoot(true);
  launchConfetti();
  audio.playSfx('upgrade');
  setTimeout(() => audio.playSfx('chest'), 200);
  if (!leveledUp) {
    setStatus(`Oppdrag fullført! +${def.rewardXp} XP og +${def.rewardCoins} mynter!`);
  }
  render();
  await savePlayer(state.player);
}

function renderQuestsList() {
  const quests = ensureQuests();
  questsListEl.innerHTML = '';

  quests.forEach((q, index) => {
    const def = getQuestDefinition(q.id);
    if (!def) return;

    const done = q.progress >= def.target;
    const pct = Math.min(100, Math.round((q.progress / def.target) * 100));

    const row = document.createElement('div');
    row.className = 'trade-row';

    const info = document.createElement('div');
    info.className = 'trade-info';
    info.style.flex = '1';

    const title = document.createElement('div');
    title.className = 'trade-title';
    title.textContent = t(`quest_${def.id}`);

    const detail = document.createElement('div');
    detail.className = 'trade-detail';
    detail.textContent = `${q.progress} / ${def.target} · ${t('rewardPrefix')} +${def.rewardXp} XP, +${def.rewardCoins} ${t('coins').toLowerCase()}`;

    const barWrap = document.createElement('div');
    barWrap.className = 'quest-progress-wrap';
    const barFill = document.createElement('div');
    barFill.className = 'quest-progress-fill';
    barFill.style.width = `${pct}%`;
    barWrap.appendChild(barFill);

    info.append(title, detail, barWrap);
    row.appendChild(info);

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = done ? t('claimBtn') : t('inProgressBtn');
    btn.disabled = !done;
    btn.addEventListener('click', () => claimQuestReward(index));
    row.appendChild(btn);

    questsListEl.appendChild(row);
  });
}

function openQuestsModal() {
  if (menuOpen) closeMenuModal();
  if (characterOpen) closeCharacterModal();
  if (marketOpen) closeMarket();
  if (chatOpen) closeChat();
  questsOpen = true;
  pressedKeys.clear();
  updateMovement();
  questsModalEl.hidden = false;
  renderQuestsList();
  audio.playSfx('click');
  focusFirstInModal(questsModalEl);
}

function closeQuestsModal() {
  questsOpen = false;
  questsModalEl.hidden = true;
}

function getPropertyDecorPositions() {
  if (!state.player.decorPositions || typeof state.player.decorPositions !== 'object') {
    state.player.decorPositions = {};
  }
  return state.player.decorPositions;
}

function startDecorMoveMode(item) {
  const isNo = document.documentElement.lang === 'no';
  const itemName = `${item.icon} ${isNo ? item.nameNo : item.nameEn}`;
  decorMovingId = item.id;
  closeDecorModal();
  if (decorMoveTextEl) {
    decorMoveTextEl.textContent = `↔️ Flytter ${itemName}: Klikk/trykk på tomten der du vil sette den!`;
  }
  if (decorMoveBannerEl) decorMoveBannerEl.hidden = false;
  const positions = getPropertyDecorPositions();
  const cur = positions[item.id] || DEFAULT_DECOR_POSITIONS[item.id] || { x: -4.0, z: -2.0 };
  if (typeof world.setDecorMoveTarget === 'function') {
    world.setDecorMoveTarget(cur);
  }
  setStatus(`↔️ Klikk på tomten din for å flytte ${itemName}!`);
}

function stopDecorMoveMode() {
  decorMovingId = null;
  if (decorMoveBannerEl) decorMoveBannerEl.hidden = true;
  if (typeof world.setDecorMoveTarget === 'function') {
    world.setDecorMoveTarget(null);
  }
  setStatus('Plasseringen ble lagret på tomten din!');
}

function getPropertyDecor() {
  if (!Array.isArray(state.player.propertyDecor)) {
    state.player.propertyDecor = [...DEFAULT_DECOR];
  }
  return state.player.propertyDecor;
}

function openDecorModal() {
  if (menuOpen) closeMenuModal();
  if (questsOpen) closeQuestsModal();
  if (characterOpen) closeCharacterModal();
  if (marketOpen) closeMarket();
  if (gearShopOpen) closeGearShop();
  if (chatOpen) closeChat();
  decorOpen = true;
  pressedKeys.clear();
  updateMovement();
  decorModalEl.hidden = false;
  renderDecorOptions();
  audio.playSfx('click');
  focusFirstInModal(decorModalEl);
}

function closeDecorModal() {
  decorOpen = false;
  decorModalEl.hidden = true;
}

function ownsDecor(decorId) {
  const def = DECOR_ITEMS.find((d) => d.id === decorId);
  if (!def) return false;
  if (def.free) return true;
  return ownsGear(`decor_${decorId}`);
}

async function buyDecorItem(item) {
  const coins = state.player.coins ?? 0;
  const playerLevel = state.player.level ?? 1;
  if (ownsDecor(item.id) || coins < item.priceCoins || playerLevel < (item.requiredLevel || 1)) {
    setStatus(t('msgNeedResources'));
    return;
  }

  state.player.coins = coins - item.priceCoins;
  state.entitlements = await grantEntitlement(`decor_${item.id}`, 'shop');

  const list = getPropertyDecor();
  if (!list.includes(item.id)) {
    list.push(item.id);
  }
  world.setPropertyDecor(list, getPropertyDecorPositions());

  const isNo = document.documentElement.lang === 'no';
  const itemName = `${item.icon} ${isNo ? item.nameNo : item.nameEn}`;
  audio.playSfx('upgrade');
  setStatus(t('msgBoughtGear', { item: itemName }));
  render();
  renderGearShop();
  await savePlayer(state.player);
}

async function toggleDecorItem(item) {
  if (!ownsDecor(item.id)) return;
  const list = getPropertyDecor();
  const isNo = document.documentElement.lang === 'no';
  const itemName = `${item.icon} ${isNo ? item.nameNo : item.nameEn}`;
  const idx = list.indexOf(item.id);
  if (idx >= 0) {
    list.splice(idx, 1);
    setStatus(t('decorRemovedMsg', { item: itemName }));
  } else {
    list.push(item.id);
    setStatus(t('decorPlacedMsg', { item: itemName }));
    audio.playSfx('collect');
  }
  world.setPropertyDecor(list, getPropertyDecorPositions());
  renderDecorOptions();
  if (gearShopOpen) renderGearShop();
  await savePlayer(state.player);
}

function renderDecorOptions() {
  const active = getPropertyDecor();
  const isNo = document.documentElement.lang === 'no';
  decorListEl.innerHTML = '';

  for (const item of DECOR_ITEMS) {
    const owned = ownsDecor(item.id);
    const placed = active.includes(item.id);
    const row = document.createElement('div');
    row.className = owned ? 'trade-row' : 'trade-row is-future';

    const info = document.createElement('div');
    info.className = 'trade-info';

    const title = document.createElement('div');
    title.className = 'trade-title';
    title.textContent = `${item.icon} ${isNo ? item.nameNo : item.nameEn}`;

    const detail = document.createElement('div');
    detail.className = 'trade-detail';
    detail.textContent = owned
      ? item.free
        ? t('decorFree')
        : t('ownedTag')
      : `${t('priceTag', { price: item.priceCoins })}`;

    info.append(title, detail);
    row.appendChild(info);

    if (owned) {
      const actions = document.createElement('div');
      actions.className = 'decor-row-actions';
      if (placed) {
        const moveBtn = document.createElement('button');
        moveBtn.type = 'button';
        moveBtn.className = 'decor-move-btn';
        moveBtn.textContent = isNo ? '↔️ Flytt' : '↔️ Move';
        moveBtn.addEventListener('click', () => startDecorMoveMode(item));
        actions.appendChild(moveBtn);
      }
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = placed ? t('decorOn') : t('decorOff');
      btn.className = placed ? 'close-btn' : '';
      btn.addEventListener('click', () => toggleDecorItem(item));
      actions.appendChild(btn);
      row.appendChild(actions);
    } else {
      const badge = document.createElement('span');
      badge.className = 'trade-badge';
      badge.textContent = isNo ? 'Kjøp i Jernvare (Kjøpesenter)' : 'Buy at Hardware (Mall)';
      row.appendChild(badge);
    }

    decorListEl.appendChild(row);
  }
}

function openMenuModal() {
  syncAdminButtonVisibility();
  if (decorOpen) closeDecorModal();
  if (questsOpen) closeQuestsModal();
  if (marketOpen) closeMarket();
  if (characterOpen) closeCharacterModal();
  if (chatOpen) closeChat();
  menuOpen = true;
  pressedKeys.clear();
  updateMovement();
  menuModalEl.hidden = false;
  syncSettingsUI();
  audio.playSfx('click');
  focusFirstInModal(menuModalEl, resumeGameBtn);
}

function closeMenuModal() {
  menuOpen = false;
  menuModalEl.hidden = true;
}

function syncSettingsUI() {
  const s = audio.getSettings();
  musicToggleEl.checked = s.musicEnabled;
  sfxToggleEl.checked = s.sfxEnabled;
  const pct = Math.round(s.volume * 100);
  volumeSliderEl.value = String(pct);
  volumeValueEl.textContent = `${pct} %`;
  const qBtn = document.getElementById('quick-sound-btn');
  if (qBtn) qBtn.textContent = s.musicEnabled || s.sfxEnabled ? '🔊' : '🔇';
}

async function saveAudioSettings(patch) {
  audio.unlock();
  audio.setSettings(patch);
  state.player.settings = audio.getSettings();
  syncSettingsUI();
  await savePlayer(state.player);
}

function openCharacterModal() {
  if (menuOpen) closeMenuModal();
  if (marketOpen) closeMarket();
  if (chatOpen) closeChat();
  characterOpen = true;
  pressedKeys.clear();
  updateMovement();
  characterModalEl.hidden = false;
  renderCharacterOptions();
  focusFirstInModal(characterModalEl);
}

function closeCharacterModal() {
  characterOpen = false;
  characterModalEl.hidden = true;
}

async function updateAppearance(patch) {
  state.player.appearance = normalizeAppearance({
    ...state.player.appearance,
    ...patch,
  });
  world.setPlayerAppearance(state.player.appearance);

  if (activeRealm === 'mall') {
    const activePet = getCurrentActivePet();
    mallWorld.refreshPlayer({
      appearance: state.player.appearance,
      equipped: getEquipped(),
      activePet: activePet ? activePet.id : 'none',
    });
  }
  renderCharacterOptions();
  await savePlayer(state.player);
}

function renderCharacterOptions() {
  const current = normalizeAppearance(state.player.appearance);
  characterOptionsEl.innerHTML = '';

  const addSwatchGroup = (label, items, selectedId, key) => {
    const group = document.createElement('div');
    group.className = 'option-group';

    const title = document.createElement('div');
    title.className = 'option-label';
    title.textContent = label;

    const row = document.createElement('div');
    row.className = 'choice-row';

    for (const item of items) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = item.id === selectedId ? 'swatch-btn is-active' : 'swatch-btn';
      btn.style.backgroundColor = item.hex;
      btn.title = item.name;
      btn.setAttribute('aria-label', `${label}: ${item.name}`);
      btn.addEventListener('click', () => updateAppearance({ [key]: item.id }));
      row.appendChild(btn);
    }

    group.append(title, row);
    characterOptionsEl.appendChild(group);
  };

  const addChoiceGroup = (label, items, selectedId, key) => {
    const group = document.createElement('div');
    group.className = 'option-group';

    const title = document.createElement('div');
    title.className = 'option-label';
    title.textContent = label;

    const row = document.createElement('div');
    row.className = 'choice-row';

    for (const item of items) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = item.id === selectedId ? 'choice-btn is-active' : 'choice-btn';
      btn.textContent = item.name;
      btn.addEventListener('click', () => updateAppearance({ [key]: item.id }));
      row.appendChild(btn);
    }

    group.append(title, row);
    characterOptionsEl.appendChild(group);
  };

  addSwatchGroup(t('skinTone'), SKIN_TONES, current.skinTone, 'skinTone');
  addChoiceGroup(t('gender'), GENDERS.map((g) => ({ ...g, name: t(g.id) })), current.gender, 'gender');
  addChoiceGroup(t('outfit'), OUTFITS_BY_GENDER[current.gender], current.outfit, 'outfit');
  addSwatchGroup(t('clothingColor'), CLOTHING_COLORS, current.clothingColor, 'clothingColor');
  addChoiceGroup(t('hat'), HATS, current.hat, 'hat');

  if (current.hat !== 'none') {
    addSwatchGroup(t('hatColor'), HAT_COLORS, current.hatColor, 'hatColor');
  }

  // Kjæledyr (Katt ved nivå 10, Hund ved nivå 20)
  const petGroup = document.createElement('div');
  petGroup.className = 'option-group';
  const petTitle = document.createElement('div');
  petTitle.className = 'option-label';
  petTitle.textContent = t('petsLabel');
  const petRow = document.createElement('div');
  petRow.className = 'choice-row';
  const playerLevel = state.player.level ?? 1;
  const activePetId = state.player.activePet || 'none';

  for (const pet of PETS) {
    const unlocked = playerLevel >= pet.requiredLevel;
    const owned = ownsPet(pet.id);
    const petName = t(`pet_${pet.id}`);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = owned && pet.id === activePetId ? 'choice-btn is-active' : 'choice-btn';

    if (pet.id === 'none' || owned) {
      btn.textContent = `${pet.icon} ${petName}`;
      btn.addEventListener('click', async () => {
        state.player.activePet = pet.id;
        syncGearAndPet();
    syncChatScopeUI();
    updateFriendsBadge();
        renderCharacterOptions();
        await savePlayer(state.player);
      });
    } else if (!unlocked) {
      btn.disabled = true;
      btn.textContent = `🔒 ${petName} (lvl ${pet.requiredLevel})`;
    } else {
      const canAfford = (state.player.coins ?? 0) >= (pet.priceCoins ?? 200);
      btn.disabled = !canAfford;
      btn.textContent = `🛒 ${pet.icon} ${petName} (${pet.priceCoins})`;
      btn.addEventListener('click', () => buyPet(pet));
    }
    petRow.appendChild(btn);
  }
  petGroup.append(petTitle, petRow);

  // Egen «Mine dyr»-oversikt i Karakter hvor du kan endre navn på katt, hund og hest når som helst!
  const ownedAnimals = [];
  for (const pet of PETS) {
    if (pet.id !== 'none' && ownsPet(pet.id)) {
      ownedAnimals.push({ id: pet.id, icon: pet.icon, speciesLabel: t(`pet_${pet.id}`) });
    }
  }
  if (typeof ownsGear === 'function' && ownsGear('horse')) {
    ownedAnimals.push({ id: 'horse', icon: '🐴', speciesLabel: 'Ridehest' });
  }
  if (ownedAnimals.length > 0) {
    const myAnimalsWrap = document.createElement('div');
    myAnimalsWrap.className = 'option-group';
    myAnimalsWrap.style.marginTop = '8px';
    const myAnimalsLabel = document.createElement('div');
    myAnimalsLabel.className = 'option-label';
    myAnimalsLabel.textContent = '🐾 Mine dyr (endre navn)';
    myAnimalsWrap.appendChild(myAnimalsLabel);

    for (const animal of ownedAnimals) {
      const row = document.createElement('div');
      row.className = 'trade-row';
      row.style.marginBottom = '6px';
      const info = document.createElement('div');
      info.className = 'trade-info';
      const title = document.createElement('div');
      title.className = 'trade-title';
      title.textContent = `${animal.icon} ${formatAnimalLabel(animal.id, animal.speciesLabel)}`;
      info.appendChild(title);
      const renameBtn = document.createElement('button');
      renameBtn.type = 'button';
      renameBtn.className = 'secondary-btn';
      renameBtn.textContent = '✏️ Endre navn';
      renameBtn.addEventListener('click', () => {
        openAnimalNameModal({
          animalId: animal.id,
          icon: animal.icon,
          speciesLabel: animal.speciesLabel,
          isRequired: !getAnimalName(animal.id),
          onDone: () => {
            syncGearAndPet();
            openCharacterModal();
          },
        });
      });
      row.append(info, renameBtn);
      myAnimalsWrap.appendChild(row);
    }
    petGroup.appendChild(myAnimalsWrap);
  }

  // Vis metthet-linje når spilleren har et aktivt kjæledyr
  const activePet = getCurrentActivePet();
  if (activePet) {
    const hunger = Math.round(getPetHunger());
    const statusText =
      hunger >= PET_HAPPY_THRESHOLD
        ? t('hungerHappy', { icon: activePet.icon, hunger })
        : t('hungerLow', { icon: activePet.icon, hunger });
    const detail = document.createElement('div');
    detail.className = 'trade-detail';
    detail.textContent = statusText;

    const barWrap = document.createElement('div');
    barWrap.className = 'quest-progress-wrap';
    const barFill = document.createElement('div');
    barFill.className = 'quest-progress-fill';
    barFill.style.width = `${hunger}%`;
    barFill.style.background = hunger >= PET_HAPPY_THRESHOLD ? '#2f7d4d' : '#d9534f';
    barWrap.appendChild(barFill);

    petGroup.append(detail, barWrap);
  }

  characterOptionsEl.appendChild(petGroup);
}

function openChat() {
  if (activeRealm && activeRealm !== 'loot') {
    setStatus('Chatten er bare åpen i byen og under looting.');
    return;
  }
  if (marketOpen || gearShopOpen || casinoOpen || arcadeOpen || adminOpen || townhallOpen || authOpen || playersModalOpen || npcOpen || characterOpen || decorOpen || menuOpen || confirmSlideOpen || questsOpen || petModalOpen || ferryOpen || ferryActive || lootSummaryOpen || slideSummaryOpen || fishModalOpen || questNoticeOpen) return;

  chatOpen = true;
  pressedKeys.clear();
  updateMovement();
  lootWorld.setMovement(0, 0);
  chatBarEl.hidden = false;
  chatInputEl.value = '';
  chatInputEl.focus();
}

function closeChat() {
  chatOpen = false;
  chatBarEl.hidden = true;
  chatInputEl.blur();
}

async function submitChat() {
  const scope = getChatScope();
  const friendIds = getFriendsList().map((f) => f.playerId);
  const myPlotHostId = getMyPlotHostId();
  const effectiveScope = scope === 'plot' && myPlotHostId ? 'plot' : scope === 'friends' ? 'friends' : 'public';
  const result = await sendChatMessage({
    playerId: sessionPlayerId,
    displayName: state.player.displayName || 'Gjest',
    text: chatInputEl.value,
    zoneId: activeRealm === 'loot' ? selectedDistrictId : lastZoneId,
    isOnProperty: activeRealm === 'loot' ? false : isOnProperty,
    inMinigame: activeRealm === 'slide',
    scope: effectiveScope,
    plotHostId: myPlotHostId,
    allowedIds: friendIds,
  });

  closeChat();

  if (!result.ok && !result.empty && result.reason) {
    setStatus(result.reason);
  } else if (result.privacyMasked) {
    setStatus('For å beskytte barn ble telefonnummer/e-post skjult i chatten.');
  } else if (result.censored) {
    setStatus('Hold en hyggelig tone! Noen ord ble skjult for å holde spillet barnevennlig.');
  }
}

const CHAT_TTL_MS = 60000;

function renderChatFeed() {
  if (!chatFeedEl) return;
  const now = Date.now();
  chatHistory = chatHistory.filter((m) => m.expiresAt > now);
  if (chatHistory.length === 0) {
    chatFeedEl.innerHTML = '';
    chatFeedEl.hidden = true;
    return;
  }

  chatFeedEl.hidden = false;
  chatFeedEl.innerHTML = '';
  for (const m of chatHistory) {
    const line = document.createElement('div');
    const classes = ['chat-msg'];
    if (m.isSelf) classes.push('is-self');
    if (m.scope === 'friends' || m.isFriendScope) classes.push('is-friend');
    if (m.scope === 'plot') classes.push('is-plot');
    if (m.expiresAt - now <= 700) classes.push('is-fading');
    line.className = classes.join(' ');
    const strong = document.createElement('strong');
    const prefix = m.scope === 'plot' ? '🏠 ' : (m.scope === 'friends' || m.isFriendScope) ? '👥 ' : '';
    strong.textContent = `${prefix}${m.sender}:`;
    const span = document.createElement('span');
    span.textContent = ` ${m.text}`;
    line.append(strong, span);
    chatFeedEl.appendChild(line);
  }
}

function addChatFeedMessage(senderName, text, isSelf = false, scopeOrFriend = false) {
  if (!chatFeedEl) return;
  const cleanText = String(text || '').trim();
  if (!cleanText) return;
  const scope = scopeOrFriend === 'plot' ? 'plot' : scopeOrFriend === 'friends' || scopeOrFriend === true ? 'friends' : 'public';
  const entry = {
    id: `${Date.now()}-${Math.random()}`,
    sender: String(senderName || 'Gjest').slice(0, 16),
    text: cleanText,
    isSelf,
    isFriendScope: scope === 'friends',
    scope,
    expiresAt: Date.now() + CHAT_TTL_MS,
  };
  chatHistory.push(entry);
  if (chatHistory.length > 5) {
    chatHistory = chatHistory.slice(-5);
  }
  renderChatFeed();

  // Myk utfading rett før meldingen fjernes etter 10 sekunder
  setTimeout(() => {
    renderChatFeed();
  }, CHAT_TTL_MS - 650);
  setTimeout(() => {
    chatHistory = chatHistory.filter((m) => m.id !== entry.id);
    renderChatFeed();
  }, CHAT_TTL_MS);
}

function describePlayerLocation(p) {
  if (p.inMinigame) {
    if (p.realm === 'loot' && p.districtId) {
      const d = getDistrictById(p.districtId);
      return `🗺️ Looter i ${d.icon} ${t(`district_${d.id}`)}`;
    }
    return `🌊 ${t('slideName')}`;
  }
  if (p.isOnProperty) {
    return `🏠 ${t('myProperty')}`;
  }
  return `📍 ${getZoneDisplayName(p.zoneId || 'home', p.zoneId || '')}`;
}

function renderPlayersList() {
  if (!playersListEl) return;
  playersListEl.innerHTML = '';

  const me = {
    playerId: sessionPlayerId,
    displayName: state.player.displayName || t('guest'),
    isOnProperty,
    inMinigame: Boolean(activeRealm),
    realm: activeRealm,
    districtId: activeRealm === 'loot' ? selectedDistrictId : null,
    zoneId: lastZoneId,
    isRegistered: Boolean(getAuthUser()),
    isSelf: true,
  };

  const all = [me, ...remotePlayersList];
  for (const p of all) {
    const row = document.createElement('div');
    row.className = 'trade-row';

    const info = document.createElement('div');
    info.className = 'trade-info';

    const title = document.createElement('div');
    title.className = 'trade-title';
    const safeDisplayName = sanitizeDisplayName(p.displayName, 'Spiller');
    title.textContent = p.isSelf
      ? `🟢 ${safeDisplayName} (deg)`
      : `🟢 ${safeDisplayName}`;

    const detail = document.createElement('div');
    detail.className = 'trade-detail';
    const regLabel = p.isRegistered ? '☁️ Registrert' : 'Gjest';
    detail.textContent = `${describePlayerLocation(p)} · ${regLabel}`;

    info.append(title, detail);
    row.appendChild(info);

    if (!p.isSelf) {
      const actions = document.createElement('div');
      actions.style.display = 'flex';
      actions.style.gap = '6px';
      actions.style.flexWrap = 'wrap';
      actions.style.justifyContent = 'flex-end';

      if (isFriend(p.playerId, safeDisplayName)) {
        const badge = document.createElement('span');
        badge.className = 'friend-badge';
        badge.textContent = '★ Venn';
        actions.appendChild(badge);
      } else if (pendingOutgoingFriends.has(p.playerId)) {
        const pendingBtn = document.createElement('button');
        pendingBtn.type = 'button';
        pendingBtn.className = 'close-btn';
        pendingBtn.disabled = true;
        pendingBtn.textContent = '⏳ Sendt';
        actions.appendChild(pendingBtn);
      } else if (!p.isRegistered) {
        const guestBtn = document.createElement('button');
        guestBtn.type = 'button';
        guestBtn.className = 'close-btn';
        guestBtn.disabled = true;
        guestBtn.title = 'Kun spillere med registrert konto kan legges til som venner.';
        guestBtn.textContent = '🔒 Gjest';
        actions.appendChild(guestBtn);
      } else {
        const addBtn = document.createElement('button');
        addBtn.type = 'button';
        addBtn.textContent = getAuthUser() ? '➕ Venn' : '🔒 Lag konto';
        addBtn.addEventListener('click', () => sendFriendRequest(p.playerId, safeDisplayName));
        actions.appendChild(addBtn);
      }

      const invBtn = document.createElement('button');
      invBtn.type = 'button';
      invBtn.className = 'secondary-btn';
      invBtn.textContent = '📨 Inviter';
      invBtn.addEventListener('click', () => {
        sendPlotInviteTo(p.playerId, safeDisplayName);
      });
      actions.appendChild(invBtn);

      const duelBtn = document.createElement('button');
      duelBtn.type = 'button';
      duelBtn.className = 'secondary-btn';
      duelBtn.textContent = '💣 Kanon';
      duelBtn.addEventListener('click', () => {
        challengePlayerToCannon(p.playerId, safeDisplayName);
      });
      actions.appendChild(duelBtn);

      const kartBtn = document.createElement('button');
      kartBtn.type = 'button';
      kartBtn.className = 'secondary-btn';
      kartBtn.textContent = '🏎️ Gokart';
      kartBtn.addEventListener('click', () => {
        challengePlayerToKart(p.playerId, safeDisplayName);
      });
      actions.appendChild(kartBtn);

      const escBtn = document.createElement('button');
      escBtn.type = 'button';
      escBtn.className = 'secondary-btn';
      escBtn.textContent = '🔐 Escape';
      escBtn.addEventListener('click', () => {
        openEscapeSetupModal({ mode: 'coop', oppId: p.playerId, oppName: safeDisplayName });
      });
      actions.appendChild(escBtn);

      const jngBtn = document.createElement('button');
      jngBtn.type = 'button';
      jngBtn.className = 'secondary-btn';
      jngBtn.textContent = '🌴 Jungel';
      jngBtn.addEventListener('click', () => {
        openJungleSetupModal({ mode: 'coop', oppId: p.playerId, oppName: safeDisplayName });
      });
      actions.appendChild(jngBtn);

      const bmbBtn = document.createElement('button');
      bmbBtn.type = 'button';
      bmbBtn.className = 'secondary-btn';
      bmbBtn.textContent = '💥 Bomber';
      bmbBtn.addEventListener('click', () => {
        openBomberSetupModal({ invitedIds: [p.playerId] });
      });
      actions.appendChild(bmbBtn);
      row.appendChild(actions);
    }

    playersListEl.appendChild(row);
  }
}

// --- Venner & chat-modus (Offentlig / Kun venner) ---
function getFriendsList() {
  if (!Array.isArray(state.player.friends)) {
    state.player.friends = [];
  }
  return state.player.friends;
}

function isFriend(playerId, displayName = '') {
  const list = getFriendsList();
  return list.some(
    (f) => f.playerId === playerId || (displayName && f.displayName.toLowerCase() === displayName.toLowerCase())
  );
}

function getMyPlotHostId() {
  if (visitingPlot) return visitingPlot.fromPlayerId;
  if (isOnProperty) return sessionPlayerId;
  return null;
}

function getPlotVisitorsCount() {
  const hostId = getMyPlotHostId();
  if (!hostId) return 0;
  return remotePlayersList.filter((rp) => rp.plotHostId && rp.plotHostId === hostId).length;
}

function getChatScope() {
  if (state.player.chatScope === 'plot') return 'plot';
  if (state.player.chatScope === 'friends') return 'friends';
  return 'public';
}

async function setChatScope(nextScope) {
  state.player.chatScope = nextScope === 'plot' ? 'plot' : nextScope === 'friends' ? 'friends' : 'public';
  syncChatScopeUI();
  setStatus(
    state.player.chatScope === 'plot'
      ? '🏠 Privat tomt-chat! Bare du og besøkende på tomten ser meldingene.'
      : state.player.chatScope === 'friends'
        ? '👥 Chat satt til KUN VENNER.'
        : '🌍 Chat satt til OFFENTLIG (alle).'
  );
  await savePlayer(state.player);
}

function syncChatScopeUI() {
  const scope = getChatScope();
  const isPlot = scope === 'plot';
  const isFriendsOnly = scope === 'friends';
  if (chatScopeBtn) {
    chatScopeBtn.textContent = isPlot ? '🏠 Tomt' : isFriendsOnly ? '👥 Venner' : '🌍 Alle';
    chatScopeBtn.classList.toggle('is-friends', isFriendsOnly);
    chatScopeBtn.classList.toggle('is-plot', isPlot);
  }
  if (chatScopeSelectEl) {
    chatScopeSelectEl.value = scope;
  }
  if (friendsChatModeBtn) {
    friendsChatModeBtn.textContent = isPlot
      ? '🏠 Privat tomt-chat'
      : isFriendsOnly
        ? '👥 Kun venner'
        : '🌍 Offentlig (alle)';
    friendsChatModeBtn.classList.toggle('is-active', scope === 'public');
  }
}

function updatePlotPresenceBanner() {
  if (!visitBannerEl || !visitBannerTextEl) return;
  if (visitingPlot) {
    const others = getPlotVisitorsCount();
    visitBannerTextEl.textContent = `🏠 Besøker ${visitingPlot.fromName}s tomt (lvl ${visitingPlot.cabinLevel}) · ${others > 0 ? `${others} der · ` : ''}💬 Privat chat`;
    visitBannerEl.hidden = false;
    if (visitHomeBtn) visitHomeBtn.hidden = false;
  } else if (isOnProperty && getPlotVisitorsCount() > 0) {
    const count = getPlotVisitorsCount();
    visitBannerTextEl.textContent = `🏠 ${count} besøkende på tomten din · 💬 Privat tomt-chat aktiv`;
    visitBannerEl.hidden = false;
    if (visitHomeBtn) visitHomeBtn.hidden = true;
  } else {
    visitBannerEl.hidden = true;
  }
}

function getOnlineFriendsCount() {
  let count = 0;
  for (const rp of remotePlayersList) {
    if (isFriend(rp.playerId, rp.displayName)) count += 1;
  }
  return count;
}

function updateFriendsBadge() {
  const onlineCount = getOnlineFriendsCount();
  if (friendsOnlineCountEl) {
    friendsOnlineCountEl.textContent = String(onlineCount);
  }
  if (friendsModalOpen) renderFriendsList();
}

const pendingOutgoingFriends = new Set();
let friendReqOpen = false;
let pendingFriendRequest = null;

function sendFriendRequest(playerId, displayName) {
  const cleanName = sanitizeDisplayName(displayName, 'Spiller');
  if (!playerId || isFriend(playerId, cleanName) || pendingOutgoingFriends.has(playerId)) return;
  if (!getAuthUser()) {
    setStatus('☁️ Du må registrere en gratis konto via «Logg inn» for å legge til venner!');
    if (playersModalOpen) closePlayersModal();
    openAuthModal('signup');
    return;
  }
  const target = remotePlayersList.find((p) => p.playerId === playerId);
  if (!target || !target.isRegistered) {
    setStatus('🔒 Du kan bare legge til spillere som har registrert en konto!');
    if (playersModalOpen) renderPlayersList();
    return;
  }
  pendingOutgoingFriends.add(playerId);
  broadcastFriendEvent({
    kind: 'request',
    targetPlayerId: playerId,
    fromName: sanitizeDisplayName(state.player.displayName, 'Spiller'),
    fromRegistered: true,
  });
  audio.playSfx('coin');
  setStatus(`📨 Sendte venneforespørsel til ${cleanName}! Venter på godkjenning.`);
  if (playersModalOpen) renderPlayersList();
}

async function addFriendConfirmed(playerId, displayName, announce = true) {
  const cleanName = sanitizeDisplayName(displayName, 'Spiller');
  if (!playerId || isFriend(playerId, cleanName)) return;
  getFriendsList().push({
    playerId,
    displayName: cleanName,
    addedAt: new Date().toISOString(),
  });
  pendingOutgoingFriends.delete(playerId);
  if (announce) {
    audio.playSfx('upgrade');
    setStatus(`🎉 Du og ${cleanName} er nå venner!`);
  }
  updateFriendsBadge();
  if (playersModalOpen) renderPlayersList();
  await savePlayer(state.player);
}

function handleFriendNetworkEvent(ev) {
  if (!ev || !ev.kind) return;
  const senderName = sanitizeDisplayName(ev.fromName, 'Spiller');
  if (ev.kind === 'request') {
    if (!getAuthUser() || !ev.fromRegistered) return;
    if (isFriend(ev.fromPlayerId, senderName)) return;
    if (activeRealm === 'cannon' || activeRealm === 'slide' || activeRealm === 'loot') return;
    pendingFriendRequest = ev;
    if (friendReqTitleEl) friendReqTitleEl.textContent = `👥 ${senderName} vil bli venn!`;
    if (friendReqTextEl) {
      friendReqTextEl.textContent = `Godkjenn forespørselen for å legge ${senderName} til i vennelisten din. Dere kan også chatte sammen i 👥 Kun venner!`;
    }
    friendReqOpen = true;
    if (friendReqModalEl) {
      friendReqModalEl.hidden = false;
      focusFirstInModal(friendReqModalEl, friendReqAcceptBtn);
    }
    audio.playSfx('coin');
    return;
  }
  if (ev.kind === 'accept') {
    addFriendConfirmed(ev.fromPlayerId, senderName, true);
    launchConfetti();
    openQuestNotice({
      icon: '👥',
      title: 'Ny venn! 🎉',
      text: `${senderName} godkjente venneforespørselen din! Dere er nå venner i LootBuds.`,
      reward: 'Bruk 👥 Venner for privat chat & dueller!',
      isComplete: true,
    });
    return;
  }
  if (ev.kind === 'decline') {
    pendingOutgoingFriends.delete(ev.fromPlayerId);
    if (playersModalOpen) renderPlayersList();
    setStatus(`${senderName} takket nei til venneforespørselen.`);
  }
}

async function removeFriend(playerId, displayName) {
  const list = getFriendsList();
  state.player.friends = list.filter(
    (f) => f.playerId !== playerId && (!displayName || f.displayName.toLowerCase() !== displayName.toLowerCase())
  );
  audio.playSfx('click');
  setStatus(`Fjernet ${displayName || 'spilleren'} fra vennelisten.`);
  updateFriendsBadge();
  if (playersModalOpen) renderPlayersList();
  await savePlayer(state.player);
}

function renderFriendsList() {
  if (!friendsListEl) return;
  const list = getFriendsList();
  const onlineCount = getOnlineFriendsCount();
  if (friendsSubtitleEl) {
    friendsSubtitleEl.textContent = `${onlineCount} av ${list.length} venner online nå`;
  }
  friendsListEl.innerHTML = '';

  if (list.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'trade-detail';
    empty.textContent = 'Du har ingen venner i listen ennå. Trykk «Finn & legg til venner» under!';
    friendsListEl.appendChild(empty);
    return;
  }

  for (const f of list) {
    const liveMatch = remotePlayersList.find(
      (rp) => rp.playerId === f.playerId || rp.displayName.toLowerCase() === f.displayName.toLowerCase()
    );
    const row = document.createElement('div');
    row.className = 'trade-row';

    const info = document.createElement('div');
    info.className = 'trade-info';
    const title = document.createElement('div');
    title.className = 'trade-title';
    title.textContent = liveMatch ? `🟢 ${f.displayName}` : `⚪ ${f.displayName}`;
    const detail = document.createElement('div');
    detail.className = 'trade-detail';
    detail.textContent = liveMatch ? describePlayerLocation(liveMatch) : 'Ikke online akkurat nå';
    info.append(title, detail);
    row.appendChild(info);

    const actions = document.createElement('div');
    actions.style.display = 'flex';
    actions.style.gap = '6px';
    if (liveMatch) {
      const invBtn = document.createElement('button');
      invBtn.type = 'button';
      invBtn.className = 'secondary-btn';
      invBtn.textContent = '📨 Inviter';
      invBtn.addEventListener('click', () => sendPlotInviteTo(liveMatch.playerId, f.displayName));
      actions.appendChild(invBtn);

      const duelBtn = document.createElement('button');
      duelBtn.type = 'button';
      duelBtn.className = 'secondary-btn';
      duelBtn.textContent = '💣';
      duelBtn.title = 'Utfordre til Kanon';
      duelBtn.addEventListener('click', () => challengePlayerToCannon(liveMatch.playerId, f.displayName));
      actions.appendChild(duelBtn);
    }
    const rmBtn = document.createElement('button');
    rmBtn.type = 'button';
    rmBtn.className = 'close-btn';
    rmBtn.textContent = '✕';
    rmBtn.title = 'Fjern venn';
    rmBtn.addEventListener('click', () => removeFriend(f.playerId, f.displayName));
    actions.appendChild(rmBtn);
    row.appendChild(actions);

    friendsListEl.appendChild(row);
  }
}

function openFriendsModal() {
  if (menuOpen) closeMenuModal();
  if (questsOpen) closeQuestsModal();
  if (characterOpen) closeCharacterModal();
  if (decorOpen) closeDecorModal();
  if (marketOpen) closeMarket();
  if (gearShopOpen) closeGearShop();
  if (casinoOpen) closeCasino();
  if (arcadeOpen) closeArcade();
  if (playersModalOpen) closePlayersModal();
  if (npcOpen) closeNpcModal();
  if (chatOpen) closeChat();

  friendsModalOpen = true;
  pressedKeys.clear();
  updateMovement();
  syncChatScopeUI();
  renderFriendsList();
  friendsModalEl.hidden = false;
  audio.playSfx('click');
  focusFirstInModal(friendsModalEl, closeFriendsBtn);
}

function closeFriendsModal() {
  friendsModalOpen = false;
  friendsModalEl.hidden = true;
}

function sendPlotInviteTo(targetPlayerId = null, targetName = 'alle') {
  const myName = sanitizeDisplayName(state.player.displayName, 'Gjest');
  const myCabinLevel = getCabin().level;
  const myDecor = getPropertyDecor();
  broadcastPlotInvite({
    targetPlayerId,
    fromName: myName,
    cabinLevel: myCabinLevel,
    decor: myDecor,
    decorPositions: getPropertyDecorPositions(),
  });
  // Bytt automatisk til privat tomt-chat når du inviterer noen til tomten din!
  state.player.chatScope = 'plot';
  syncChatScopeUI();
  savePlayer(state.player);
  audio.playSfx('coin');
  setStatus(
    targetPlayerId
      ? `📨 Inviterte ${targetName} til huset ditt (lvl ${myCabinLevel})! Privat tomt-chat er nå aktiv.`
      : `📨 Inviterte alle online til huset ditt (lvl ${myCabinLevel})! Privat tomt-chat er nå aktiv.`
  );
}

function showPlotInviteModal(invite) {
  if (!invite || activeRealm) return;
  pendingInvite = invite;
  const hostName = sanitizeDisplayName(invite.fromName, 'En spiller');
  const hostLvl = Math.max(1, Number(invite.cabinLevel || 1));
  if (inviteTitleEl) inviteTitleEl.textContent = `🏠 ${hostName} inviterer deg!`;
  if (inviteTextEl) {
    inviteTextEl.textContent = `Vil du besøke ${hostName} sin tomt og se huset (${getTranslatedBuildingName(hostLvl)}, Nivå ${hostLvl})?`;
  }
  inviteModalOpen = true;
  pressedKeys.clear();
  updateMovement();
  inviteModalEl.hidden = false;
  audio.playSfx('coin');
  focusFirstInModal(inviteModalEl, inviteAcceptBtn);
}

function closePlotInviteModal() {
  inviteModalOpen = false;
  pendingInvite = null;
  if (inviteModalEl) inviteModalEl.hidden = true;
}

function startVisitingPlot(invite) {
  if (!invite) return;
  if (playersModalOpen) closePlayersModal();
  if (decorOpen) closeDecorModal();
  if (menuOpen) closeMenuModal();
  if (activeRealm === 'mall') closeMall3D();
  visitingPlot = {
    fromPlayerId: invite.fromPlayerId,
    fromName: sanitizeDisplayName(invite.fromName, 'Spiller'),
    cabinLevel: Math.max(1, Number(invite.cabinLevel || 1)),
    decor: Array.isArray(invite.decor) ? invite.decor : [],
    decorPositions: invite.decorPositions && typeof invite.decorPositions === 'object' ? invite.decorPositions : {},
  };
  world.setCabinLevel(visitingPlot.cabinLevel, false);
  world.setPropertyDecor(visitingPlot.decor, visitingPlot.decorPositions || {});
  if (typeof world.setPlotLabel === 'function') {
    world.setPlotLabel(`${visitingPlot.fromName}s tomt`, '#0f766e');
  }
  if (typeof world.teleportPlayer === 'function') {
    world.teleportPlayer(0, -1.6);
  }
  // Slå på privat tomt-chat automatisk når du besøker en venns tomt!
  state.player.chatScope = 'plot';
  syncChatScopeUI();
  world.syncRemotePlayers(remotePlayersList, getMyPlotHostId());
  updatePlotPresenceBanner();
  setStatus(`🏠 Du besøker nå ${visitingPlot.fromName} sin eiendom! 💬 Privat tomt-chat aktiv!`);
  audio.playSfx('upgrade');
  render();
}

function stopVisitingPlot() {
  if (!visitingPlot) return;
  visitingPlot = null;
  if (state.player.chatScope === 'plot') {
    state.player.chatScope = 'public';
    syncChatScopeUI();
  }
  world.setCabinLevel(getCabin().level, false);
  world.setPropertyDecor(getPropertyDecor(), getPropertyDecorPositions());
  if (typeof world.setPlotLabel === 'function') {
    world.setPlotLabel('Din eiendom', '#2f7d4d');
  }
  if (typeof world.teleportPlayer === 'function') {
    world.teleportPlayer(0, 2.2);
  }
  world.syncRemotePlayers(remotePlayersList, getMyPlotHostId());
  updatePlotPresenceBanner();
  setStatus('🏠 Tilbake på din egen eiendom!');
  audio.playSfx('click');
  render();
}

function openPlayersModal() {
  if (menuOpen) closeMenuModal();
  if (questsOpen) closeQuestsModal();
  if (characterOpen) closeCharacterModal();
  if (decorOpen) closeDecorModal();
  if (marketOpen) closeMarket();
  if (gearShopOpen) closeGearShop();
  if (casinoOpen) closeCasino();
  if (npcOpen) closeNpcModal();
  if (chatOpen) closeChat();

  playersModalOpen = true;
  pressedKeys.clear();
  updateMovement();
  renderPlayersList();
  playersModalEl.hidden = false;
  audio.playSfx('click');
  focusFirstInModal(playersModalEl, closePlayersBtn);
}

function closePlayersModal() {
  playersModalOpen = false;
  playersModalEl.hidden = true;
}

// Tegn chatboble lokalt, vis i felles chat-hjørne og send videre til andre spillere
subscribeToChat((message) => {
  world.showChatBubble(message.text, 6);
  addChatFeedMessage(
    message.displayName || state.player.displayName || t('guest'),
    message.text,
    true,
    message.scope
  );
  broadcastChatMessage(message);
});

function updateMultiplayerStatusUI(info = getMultiplayerInfo()) {
  if (onlineCountEl) {
    onlineCountEl.textContent = String(info.onlineCount || 1);
  }
  if (mpStatusTextEl) {
    if (info.mode === 'supabase') {
      const region = SERVER_REGIONS.find((r) => r.id === info.room);
      const roomLabel = region ? region.label : info.room;
      if (info.connectionState === 'error') {
        mpStatusTextEl.textContent = `⚠️ Multiplayer-feil: ${info.detail || 'Prøv å laste på nytt'}`;
      } else if (info.connectionState === 'connecting') {
        mpStatusTextEl.textContent = `⏳ Kobler til ${roomLabel}...`;
      } else {
        mpStatusTextEl.textContent = t('mpLiveStatus', {
          count: info.onlineCount || 1,
          room: roomLabel,
        });
      }
    } else {
      mpStatusTextEl.textContent = t('mpLocalStatus');
    }
  }
}

async function startMultiplayerConnection() {
  const room = state.player.serverRoom || 'no-1';
  if (serverSelectEl) serverSelectEl.value = room;
  if (playerNameInputEl) playerNameInputEl.value = state.player.displayName || '';
  if (playerAgeSelectEl) playerAgeSelectEl.value = state.player.ageGroup || 'ukjent';
  if (playerCountrySelectEl) playerCountrySelectEl.value = state.player.countryPref || 'auto';
  await connectMultiplayer({
    playerId: sessionPlayerId,
    serverRoom: room,
    onPlayersChange: (players) => {
      remotePlayersList = players.map((p) => ({
        ...p,
        displayName: sanitizeDisplayName(p.displayName, 'Spiller'),
      }));
      if (activeRealm !== 'bomber') {
        world.syncRemotePlayers(remotePlayersList, getMyPlotHostId());
        updatePlotPresenceBanner();
      }
      updateFriendsBadge();
      if (playersModalOpen) renderPlayersList();
    },
    onChatMessage: (message) => {
      if (!message || !message.text) return;
      const safeName = sanitizeDisplayName(message.displayName, 'Spiller');
      const senderIsFriend = isFriend(message.playerId, safeName);
      const myPlotHostId = getMyPlotHostId();

      // Privat tomt-chat: vis BARE til verten og besøkende på nøyaktig samme tomt!
      if (message.scope === 'plot') {
        if (!myPlotHostId || message.plotHostId !== myPlotHostId) return;
      } else {
        // Hvis avsender sendte KUN til venner, vis bare hvis vi er venner!
        if (message.scope === 'friends' && !senderIsFriend) return;
        // Hvis jeg selv har valgt «Kun venner»-chat, filtrer bort ikke-venner!
        if (getChatScope() === 'friends' && !senderIsFriend) return;
        // Hvis jeg står i privat tomt-chat, skjul offentlig støy fra byen!
        if (getChatScope() === 'plot' && myPlotHostId) return;
      }

      const safeText = censorText(message.text).text;
      addChatFeedMessage(safeName, safeText, false, message.scope);
      if (activeRealm) return;
      const senderOnSamePlot = Boolean(myPlotHostId && message.scope === 'plot' && message.plotHostId === myPlotHostId);
      if (isOnProperty && !senderOnSamePlot) return;
      world.showRemoteChatBubble(message.playerId, safeText, 6);
    },
    onPlotInvite: (invite) => {
      showPlotInviteModal(invite);
    },
    onCannonEvent: (ev) => {
      handleCannonNetworkEvent(ev);
    },
    onKartEvent: (ev) => {
      handleKartNetworkEvent(ev);
    },
    onEscapeEvent: (ev) => {
      handleEscapeNetworkEvent(ev);
    },
    onJungleEvent: (ev) => {
      handleJungleNetworkEvent(ev);
    },
    onBomberEvent: (ev) => {
      handleBomberNetworkEvent(ev);
    },
    onProposalEvent: (proposal) => {
      applyIncomingProposal(proposal);
    },
    onFriendEvent: (ev) => {
      handleFriendNetworkEvent(ev);
    },
    onStatusChange: (info) => {
      updateMultiplayerStatusUI(info);
    },
  });
  updateMultiplayerStatusUI();
}

// Utfører en byttehandel og lagrer de oppdaterte ressursene i db.js
async function executeTrade(trade) {
  if (!canAffordTrade(trade, state.inventory, state.player.coins ?? 0)) {
    setStatus(trade.isCoinBuy
      ? 'Du trenger litt flere 🪙 mynter for dette kjøpet!'
      : 'Du trenger litt flere ressurser for å gjøre dette byttet.');
    return;
  }

  for (const [key, amount] of Object.entries(trade.give)) {
    if (key === 'coins') {
      state.player.coins = Math.max(0, (state.player.coins ?? 0) - amount);
    } else {
      state.inventory[key] = (state.inventory[key] ?? 0) - amount;
    }
  }
  for (const [key, amount] of Object.entries(trade.receive)) {
    if (key === 'coins') {
      state.player.coins = (state.player.coins ?? 0) + amount;
    } else {
      state.inventory[key] = (state.inventory[key] ?? 0) + amount;
    }
  }

  audio.playSfx(trade.isCoinBuy ? 'coin' : 'collect');
  setStatus(trade.isCoinBuy
    ? `Kjøpt! Du fikk ${formatResourceBundle(trade.receive)}.`
    : `Bytte fullført! Du fikk ${formatResourceBundle(trade.receive)}.`);
  if (trade.receive.copper) {
    trackQuestEvent('trade_copper', trade.receive.copper);
  }
  grantXp(trade.isCoinBuy ? 5 : 10);
  render();

  await savePlayer(state.player);
  for (const key of Object.keys({ ...trade.give, ...trade.receive })) {
    if (key !== 'coins') {
      await upsertInventoryItem(key, state.inventory[key]);
    }
  }
}

// Tegner de skattekistene spilleren ikke har åpnet ennå
function syncSurprises() {
  const opened = getOpenedChests();
  const remaining = SURPRISE_SPOTS.filter((spot) => !opened.includes(spot.id));
  world.setSurprises(remaining);
}

// Regner ut gangretning ut fra piltastene (og WASD hvis man vil)
function updateMovement() {
  let dx = 0;
  let dz = 0;

  if (pressedKeys.has('ArrowLeft') || pressedKeys.has('KeyA')) dx -= 1;
  if (pressedKeys.has('ArrowRight') || pressedKeys.has('KeyD')) dx += 1;
  if (pressedKeys.has('ArrowUp') || pressedKeys.has('KeyW')) dz -= 1;
  if (pressedKeys.has('ArrowDown') || pressedKeys.has('KeyS')) dz += 1;

  world.setMovement(dx, dz);
}

// Håndterer funn av en skjult skattekiste
async function handleSurpriseFound(surprise) {
  if (!surprise) return;

  const opened = getOpenedChests();
  if (opened.includes(surprise.id)) return;

  opened.push(surprise.id);
  const reward = surprise.reward;

  state.inventory.wood += reward.wood;
  state.inventory.stone += reward.stone;
  state.player.coins = (state.player.coins ?? 0) + reward.coins;

  const isIslandChest = surprise.zoneId === 'island';
  const chestTitle = isIslandChest ? 'Storskatt på Gulløya! 🏝️' : 'Du fant en skattekiste! 🎉';
  const totalChests = SURPRISE_SPOTS.length;
  const foundCount = opened.length;

  setStatus(
    `Skattekiste! +${reward.wood} tre, +${reward.stone} stein og +${reward.coins} mynter!`
  );
  trackQuestEvent('chest', 1);
  const leveledUp = grantXp(20, true);
  world.celebrateLoot(true);
  launchConfetti();
  audio.playSfx('chest');
  setTimeout(() => audio.playSfx('coin'), 180);
  if (leveledUp) {
    setTimeout(() => audio.playSfx('upgrade'), 360);
  }
  render();

  const extraLevel = leveledUp ? ` · 🎉 Nivå ${state.player.level}!` : '';
  openQuestNotice({
    icon: isIslandChest ? '💎' : '🧰',
    title: chestTitle,
    text: `Du åpnet en skjult skattekiste! (${foundCount} av ${totalChests} skattekister funnet i verdenen!)`,
    reward: `+${reward.wood} tre · +${reward.stone} stein · +${reward.coins} mynter · +20 XP${extraLevel}`,
    isComplete: true,
  });

  await upsertInventoryItem('wood', state.inventory.wood);
  await upsertInventoryItem('stone', state.inventory.stone);
  await savePlayer(state.player);
}

// Håndterer oppsamling av én ressurs
async function handleCollected(result) {
  if (!result) return;

  if (result.surprise) {
    await handleSurpriseFound(result.surprise);
    return;
  }

  const type = result.type;
  state.inventory[type] = (state.inventory[type] ?? 0) + 1;
  roundScore += 1;

  if (type === 'wood') {
    roundWood += 1;
    setStatus('+1 tre samlet!');
  } else if (type === 'copper') {
    roundCopper += 1;
    setStatus('+1 kobber samlet!');
  } else {
    roundStone += 1;
    setStatus('+1 stein samlet!');
  }

  audio.playSfx('collect');
  render();

  if (roundActive) {
    spawnRandomResource();
  }

  await upsertInventoryItem(type, state.inventory[type]);
}

function spawnRandomResource() {
  const roll = Math.random();
  let type = 'stone';

  if (activeRealm === 'quarry') {
    // I Gruvedalen finner du masse stein og sjeldnere kobber
    if (roll < 0.32) type = 'copper';
    else if (roll < 0.85) type = 'stone';
    else type = 'wood';
  } else {
    type = roll < 0.75 ? 'wood' : 'stone';
  }

  world.spawnResource(type);
}

// Starter eller gjenopptar nedtellingen på 30 sekunder mellom runder
function startCooldown(seconds = COOLDOWN_SECONDS) {
  if (cooldownTimerId) {
    clearInterval(cooldownTimerId);
    cooldownTimerId = null;
  }

  cooldownLeft = Math.max(0, Math.ceil(seconds));
  render();

  if (cooldownLeft <= 0) return;

  cooldownTimerId = setInterval(() => {
    cooldownLeft = Math.max(0, cooldownLeft - 1);
    render();

    if (cooldownLeft <= 0) {
      clearInterval(cooldownTimerId);
      cooldownTimerId = null;
      if (!roundActive) {
        setStatus('Klar for en ny reise! Trykk Space eller Start.');
      }
    }
  }, 1000);
}

function setAuthFeedback(text, kind = 'info') {
  if (!authFeedbackEl) return;
  if (!text) {
    authFeedbackEl.hidden = true;
    authFeedbackEl.textContent = '';
    return;
  }
  authFeedbackEl.hidden = false;
  authFeedbackEl.textContent = text;
  authFeedbackEl.className =
    kind === 'error'
      ? 'auth-feedback is-error'
      : kind === 'ok'
        ? 'auth-feedback is-ok'
        : 'auth-feedback';
}

function updateAccountUI(syncStatus = getCloudSyncStatus()) {
  if (accountPillBtn) {
    if (syncStatus.signedIn) {
      const shortMail = String(syncStatus.email || 'Konto').split('@')[0].slice(0, 12);
      const icon =
        syncStatus.status === 'synced'
          ? '✅'
          : syncStatus.status === 'syncing'
            ? '⏳'
            : '⚠️';
      accountPillBtn.textContent = `${icon} ${shortMail}`;
      accountPillBtn.classList.toggle('is-synced', syncStatus.status === 'synced');
      accountPillBtn.classList.toggle(
        'is-warn',
        syncStatus.status === 'setup_needed' || syncStatus.status === 'error'
      );
    } else {
      accountPillBtn.textContent = '☁️ Logg inn';
      accountPillBtn.classList.remove('is-synced', 'is-warn');
    }
  }

  if (authSignedOutViewEl && authSignedInViewEl) {
    authSignedOutViewEl.hidden = syncStatus.signedIn;
    authSignedInViewEl.hidden = !syncStatus.signedIn;
  }

  if (syncStatus.signedIn) {
    if (authUserEmailEl) authUserEmailEl.textContent = syncStatus.email || 'Innlogget';
    if (authSyncTextEl) authSyncTextEl.textContent = syncStatus.message || '';
    if (authSyncTimeEl) {
      authSyncTimeEl.textContent = syncStatus.lastSyncedAt
        ? `Sist synkronisert: ${formatClock(syncStatus.lastSyncedAt)}`
        : '';
    }
    if (authSyncBoxEl) {
      authSyncBoxEl.classList.toggle('is-warn', syncStatus.status === 'setup_needed');
      authSyncBoxEl.classList.toggle('is-error', syncStatus.status === 'error');
    }
  } else {
    if (authTabLoginBtn) authTabLoginBtn.classList.toggle('is-active', authMode === 'login');
    if (authTabSignupBtn) authTabSignupBtn.classList.toggle('is-active', authMode === 'signup');
    if (authNameWrapEl) authNameWrapEl.hidden = authMode !== 'signup';
    if (authSubmitBtn) {
      authSubmitBtn.textContent = authBusy
        ? 'Vent...'
        : authMode === 'login'
          ? 'Logg inn'
          : 'Lag konto & lagre i skyen';
      authSubmitBtn.disabled = authBusy;
    }
    if (authPasswordInputEl) {
      authPasswordInputEl.autocomplete = authMode === 'login' ? 'current-password' : 'new-password';
    }
    if (authGuestNoteEl) {
      authGuestNoteEl.innerHTML =
        `💾 <strong>Gjestefremgangen din er trygg:</strong> Nivå <strong>${state.player.level ?? 1}</strong> · ` +
        `<strong>${state.player.coins ?? 0}</strong> mynter · bolignivå <strong>${getCabin().level}</strong> — lagres i skyen så snart du oppretter konto!`;
    }
  }
}

function openAuthModal(defaultMode = 'login') {
  if (menuOpen) closeMenuModal();
  if (questsOpen) closeQuestsModal();
  if (characterOpen) closeCharacterModal();
  if (decorOpen) closeDecorModal();
  if (marketOpen) closeMarket();
  if (casinoOpen) closeCasino();
  if (arcadeOpen) closeArcade();
  if (adminOpen) closeAdminPanel();
  if (playersModalOpen) closePlayersModal();
  if (npcOpen) closeNpcModal();
  if (chatOpen) closeChat();

  authMode = defaultMode;
  authOpen = true;
  pressedKeys.clear();
  updateMovement();
  setAuthFeedback('');
  updateAccountUI();
  authModalEl.hidden = false;
  audio.playSfx('click');
  focusFirstInModal(authModalEl, getAuthUser() ? authPushBtn : authEmailInputEl);
}

function closeAuthModal() {
  authOpen = false;
  authModalEl.hidden = true;
}

async function applyCloudStoreToGame() {
  const defaults = createInitialState();
  const savedPlayer = await getPlayer();
  const savedInventory = await getInventory();
  const savedBuildings = await getBuildings();
  const savedEntitlements = await getEntitlements();

  state = {
    player: savedPlayer || defaults.player,
    inventory: {
      wood: savedInventory.wood ?? defaults.inventory.wood,
      stone: savedInventory.stone ?? defaults.inventory.stone,
      copper: savedInventory.copper ?? defaults.inventory.copper,
    },
    buildings: savedBuildings.length > 0 ? savedBuildings : defaults.buildings,
    entitlements: savedEntitlements,
  };
  state.player.appearance = normalizeAppearance(state.player.appearance);
  ensureQuests();

  setLanguagePreference(state.player.language || 'auto');
  applyStaticTranslations();
  if (state.player.settings) audio.setSettings(state.player.settings);
  syncSettingsUI();

  try {
    world.setPlayerAppearance(state.player.appearance);
    if (typeof world.setLocalDisplayName === 'function') {
      world.setLocalDisplayName(state.player.displayName || 'Gjest');
    }
    if (typeof world.setIslandUnlocked === 'function') {
      world.setIslandUnlocked(hasIslandPass());
    }
    applySeasonAndHoliday(state.player.seasonOverride || 'auto', true);
    syncGearAndPet();
    syncChatScopeUI();
    updateFriendsBadge();
    syncNpcMarkers();
    world.setCabinLevel(getCabin().level, false);
    world.setPropertyDecor(getPropertyDecor(), getPropertyDecorPositions());
    syncSurprises();
  } catch (err) {
    console.warn('Feil under synk etter skyhenting:', err);
  }
  render();
  if (playerNameInputEl) playerNameInputEl.value = state.player.displayName || '';
  if (playerAgeSelectEl) playerAgeSelectEl.value = state.player.ageGroup || 'ukjent';
  if (playerCountrySelectEl) playerCountrySelectEl.value = state.player.countryPref || 'auto';
}

subscribeToSyncStatus((status) => updateAccountUI(status));

async function loadGame() {
  const defaults = createInitialState();

  // Sjekk om spilleren allerede er logget inn i Supabase og hent evt. skylagring først!
  const authUser = await initAuthSession();
  if (authUser) {
    await pullCloudSave();
  }

  const savedPlayer = await getPlayer();
  const savedInventory = await getInventory();
  const savedBuildings = await getBuildings();
  const savedEntitlements = await getEntitlements();

  state = {
    player: savedPlayer || defaults.player,
    inventory: {
      wood: savedInventory.wood ?? defaults.inventory.wood,
      stone: savedInventory.stone ?? defaults.inventory.stone,
      copper: savedInventory.copper ?? defaults.inventory.copper,
    },
    buildings: savedBuildings.length > 0 ? savedBuildings : defaults.buildings,
    entitlements: savedEntitlements,
  };

  state.player.appearance = normalizeAppearance(state.player.appearance);
  ensureQuests();

  setLanguagePreference(state.player.language || 'auto');
  applyStaticTranslations();

  if (state.player.settings) {
    audio.setSettings(state.player.settings);
  }
  syncSettingsUI();
  audio.setMusicMode('adventure');

  if (!savedPlayer) {
    await savePlayer(state.player);
    await upsertInventoryItem('wood', state.inventory.wood);
    await upsertInventoryItem('stone', state.inventory.stone);
    await upsertInventoryItem('copper', state.inventory.copper);
    await saveBuilding(getCabin());
  }

  // Gjenoppta eventuell pause-nedtelling etter sidelasting
  const remainingCooldown = state.player.nextMinigameAt
    ? (state.player.nextMinigameAt - Date.now()) / 1000
    : 0;
  if (remainingCooldown > 0) {
    startCooldown(remainingCooldown);
  }

  // Vis lagret nivå, XP, ressurser og bolignivå MED ÉN GANG før 3D-oppdateringer!
  render();

  try {
    world.setPlayerAppearance(state.player.appearance);
    if (typeof world.setLocalDisplayName === 'function') {
      world.setLocalDisplayName(state.player.displayName || 'Gjest');
    }
    if (typeof world.setIslandUnlocked === 'function') {
      world.setIslandUnlocked(hasIslandPass());
    }
    applySeasonAndHoliday(state.player.seasonOverride || 'auto', true);
    syncGearAndPet();
    syncChatScopeUI();
    updateFriendsBadge();
    syncNpcMarkers();
    world.setCabinLevel(getCabin().level, false);
    world.setPropertyDecor(getPropertyDecor(), getPropertyDecorPositions());
    syncSurprises();
  } catch (err) {
    console.warn('Feil under 3D-synk ved oppstart:', err);
  }
  render();
  startMultiplayerConnection();

  // Gi tydelig beskjed hvis spilleren allerede har låst opp et kjæledyr som ikke er kjøpt ennå
  const seenNotices = getPetNoticeSeen();
  const levelNow = state.player.level ?? 1;
  const offerPet = PETS.find(
    (p) => p.id !== 'none' && levelNow >= p.requiredLevel && !ownsPet(p.id) && !seenNotices.includes(p.id)
  );
  if (offerPet) {
    openPetUnlockModal(offerPet);
  }
}

// Oppgraderer boligen og låser opp nye områder når du når riktig nivå
async function upgradeCabin() {
  const cabin = getCabin();
  const cost = getUpgradeCost(cabin.level);

  if (
    state.inventory.wood < cost.wood ||
    state.inventory.stone < cost.stone ||
    (state.inventory.copper ?? 0) < cost.copper
  ) {
    setStatus('Du trenger litt flere ressurser først.');
    return;
  }

  if (!isOnProperty) {
    setStatus('Gå tilbake til eiendommen din for å oppgradere!');
    return;
  }

  const oldLevel = cabin.level;
  state.inventory.wood -= cost.wood;
  state.inventory.stone -= cost.stone;
  state.inventory.copper = (state.inventory.copper ?? 0) - cost.copper;
  cabin.level += 1;

  world.setCabinLevel(cabin.level, true);
  audio.playSfx('upgrade');

  const newlyUnlocked = GATES.find(
    (gate) => gate.requiredCabinLevel > oldLevel && gate.requiredCabinLevel <= cabin.level
  );

  const newName = getBuildingName(cabin.level).toLowerCase();

  if (newlyUnlocked) {
    const zoneName = getZoneById(newlyUnlocked.zoneId).name;
    setStatus(`Hurra! Du har nå ${newName} (nivå ${cabin.level}) – porten til ${zoneName} er åpen!`);
  } else {
    setStatus(`Hurra! Du har nå ${newName} på nivå ${cabin.level}!`);
  }

  trackQuestEvent('upgrade', 1);
  grantXp(35);
  render();

  await savePlayer(state.player);
  await upsertInventoryItem('wood', state.inventory.wood);
  await upsertInventoryItem('stone', state.inventory.stone);
  await upsertInventoryItem('copper', state.inventory.copper);
  await saveBuilding(cabin);
}

// Avslutter 2D-vannsklien, bytter tilbake til eventyrmusikk og starter 30 sek pause
async function endMinigame(statsArg = null) {
  roundActive = false;
  activeRealm = null;
  clearInterval(timerId);
  timerId = null;

  slideGame.stop();
  slideOverlayEl.hidden = true;
  audio.setMusicMode('adventure');

  state.player.nextMinigameAt = Date.now() + COOLDOWN_SECONDS * 1000;
  startCooldown(COOLDOWN_SECONDS);

  const parts = [];
  if (roundWood > 0) parts.push(`${roundWood} tre`);
  if (roundStone > 0) parts.push(`${roundStone} stein`);
  if (roundCopper > 0) parts.push(`${roundCopper} kobber`);
  if (roundCoins > 0) parts.push(`${roundCoins} mynter`);
  const summary = parts.length > 0 ? parts.join(', ') : 'ingen ting denne gangen';

  setStatus(`Ferdig i vannsklien! Du fikk ${summary}. Neste tur om ${COOLDOWN_SECONDS} sek.`);
  trackQuestEvent('slide', 1);

  const stats = statsArg || {
    collectedPickups: roundScore,
    totalPickups: Math.max(roundScore, 1),
    obstaclesHit: slideHits,
    perfectAll: false,
    noHits: slideHits === 0,
  };
  let bonusCoins = 0;
  let bonusXp = 12;
  const bonusParts = [];
  if (stats.perfectAll) {
    bonusCoins += 25;
    bonusXp += 45;
    bonusParts.push('Alt fanget! +25 mynter & +45 XP');
  }
  if (stats.noHits) {
    bonusCoins += 15;
    bonusXp += 25;
    bonusParts.push('Feilfritt løp (0 krasj)! +15 mynter & +25 XP');
  }

  state.player.coins = (state.player.coins ?? 0) + bonusCoins;
  roundCoins += bonusCoins;
  const leveledUp = grantXp(bonusXp, true);
  render();

  await savePlayer(state.player);
  await recordMinigameScore('waterslide_3d', roundScore, ROUND_SECONDS * 1000);

  openSlideSummaryModal({ ...stats, bonusParts, bonusXp, leveledUp });
}

function openSlideSummaryModal(stats) {
  const wonBig = Boolean(stats.perfectAll || stats.noHits);
  slideSummaryIconEl.textContent = stats.perfectAll ? '🏆' : stats.noHits ? '✨' : '🏁';
  slideSummaryTitleEl.textContent = stats.perfectAll
    ? 'PERFEKT! Alt fanget! 🎉'
    : stats.noHits
      ? 'I MÅL! Feilfritt løp! 🎉'
      : 'I MÅL! Flott tur! 🏁';
  slideSummarySubEl.textContent = `Poeng: ${roundScore} · Fanget ${stats.collectedPickups} / ${stats.totalPickups}`;

  if (stats.bonusParts.length > 0) {
    slideSummaryBonusEl.hidden = false;
    slideSummaryBonusEl.textContent = `★ ${stats.bonusParts.join(' · ')}`;
  } else {
    slideSummaryBonusEl.hidden = true;
  }

  slideSummaryGridEl.innerHTML = '';
  const chips = [
    { icon: '🎯', value: `${stats.collectedPickups}/${stats.totalPickups}`, label: 'Fanget', style: stats.perfectAll ? 'is-quest' : '' },
    {
      icon: stats.obstaclesHit === 0 ? '🛡️' : '💥',
      value: stats.obstaclesHit === 0 ? '0' : `-${stats.obstaclesHit * 2}p`,
      label: stats.obstaclesHit === 0 ? '0 krasj!' : `${stats.obstaclesHit} krasj`,
      style: stats.obstaclesHit === 0 ? 'is-rare' : '',
    },
    { icon: '🪙', value: `+${roundCoins}`, label: t('coins'), style: 'is-rare' },
    { icon: '⭐', value: `+${stats.bonusXp}`, label: 'XP', style: 'is-rare' },
  ];
  if (roundCopper > 0) chips.push({ icon: '🔶', value: `+${roundCopper}`, label: t('copper'), style: 'is-rare' });
  if (roundWood > 0) chips.push({ icon: '🪵', value: `+${roundWood}`, label: t('wood'), style: '' });
  if (roundStone > 0) chips.push({ icon: '🪨', value: `+${roundStone}`, label: t('stone'), style: '' });
  if (stats.leveledUp) {
    chips.push({ icon: '🎉', value: `${t('levelWord')} ${state.player.level}`, label: getTranslatedPlayerTitle(state.player.level ?? 1), style: 'is-quest' });
  }

  chips.forEach((chip, idx) => {
    const el = document.createElement('div');
    el.className = chip.style ? `loot-chip ${chip.style}` : 'loot-chip';
    el.style.animationDelay = `${idx * 65}ms`;
    el.innerHTML = `<span class="loot-chip-icon">${chip.icon}</span><strong class="loot-chip-value">${chip.value}</strong><span class="loot-chip-label">${chip.label}</span>`;
    slideSummaryGridEl.appendChild(el);
  });

  world.celebrateLoot(wonBig);
  if (wonBig) {
    launchConfetti();
    audio.playSfx('upgrade');
    setTimeout(() => audio.playSfx('chest'), 220);
  } else {
    audio.playSfx('chest');
  }

  slideSummaryCloseBtn.textContent = document.body.classList.contains('is-mobile') ? t('lootSumAwesome') : t('lootSumAwesomeEnter');
  slideSummaryOpen = true;
  pressedKeys.clear();
  updateMovement();
  slideSummaryModalEl.hidden = false;
  focusFirstInModal(slideSummaryModalEl, slideSummaryCloseBtn);
}

function closeSlideSummaryModal() {
  if (!slideSummaryOpen) return;
  slideSummaryOpen = false;
  slideSummaryModalEl.hidden = true;
  maybeShowPendingPetOffer();
}

function openActivityConfirm(activity = 'loot', portalOverride = null) {
  if (roundActive || confirmSlideOpen) return;

  if (activity === 'loot') {
    const portal = portalOverride || nearPortal;
    if (!portal) {
      const activeObj = getActiveNpcObjective();
      if (activeObj && activeObj.kind === 'active') {
        const qp = getPortalByDistrict(activeObj.district.id);
        setStatus(t('portalQuestHint', { icon: qp.icon, name: qp.name }));
      } else {
        setStatus(t('portalGoHint'));
      }
      audio.playSfx('click');
      return;
    }
    if (portal.zoneId === 'island' && !hasIslandPass()) {
      setStatus(`Du trenger Ferje-pass til Gulløya (Nivå ${ISLAND_UNLOCK.requiredLevel} + ${ISLAND_UNLOCK.passPriceCoins} mynter)!`);
      audio.playSfx('click');
      return;
    }
    selectedDistrictId = portal.districtId;
  }

  if (activity === 'slide' && !nearSlidePortal) {
    setStatus('Gå bort til 🌊 Vannsklie-portalen (merket med S på kartet) for å kjøre vannsklien!');
    audio.playSfx('click');
    return;
  }

  if (cooldownLeft > 0) {
    setStatus(`Liten pause – neste runde er klar om ${cooldownLeft} sek.`);
    return;
  }

  audio.unlock();
  if (menuOpen) closeMenuModal();
  if (questsOpen) closeQuestsModal();
  if (characterOpen) closeCharacterModal();
  if (marketOpen) closeMarket();
  if (chatOpen) closeChat();
  fishing.cancel();

  pressedKeys.clear();
  updateMovement();
  pendingActivity = activity;

  if (activity === 'loot') {
    const activeDistrict = getDistrictById(selectedDistrictId);
    const activeObj = getActiveNpcObjective();
    const wrongPortal =
      activeObj && activeObj.kind === 'active' && activeObj.district.id !== activeDistrict.id;
    confirmSlideTitleEl.textContent = t('portalConfirmTitle', {
      icon: activeDistrict.icon,
      name: t(`district_${activeDistrict.id}`),
    });
    if (wrongPortal) {
      const qp = getPortalByDistrict(activeObj.district.id);
      confirmSlideSubEl.textContent = `Obs: Oppdraget fra ${activeObj.npc.name} kan bare gjøres i ${qp.icon} ${qp.name}! (Følg pilen!)`;
    } else {
      confirmSlideSubEl.textContent = activeDistrict.description;
    }
    districtPickerEl.hidden = true;
    districtPickerEl.innerHTML = '';
  } else {
    confirmSlideTitleEl.textContent = t('confirmSlideTitle');
    confirmSlideSubEl.textContent = t('confirmSlideSubShort');
    districtPickerEl.hidden = true;
  }

  confirmSlideOpen = true;
  confirmSlideModalEl.hidden = false;
  audio.playSfx('click');
}

function closeSlideConfirm() {
  confirmSlideOpen = false;
  confirmSlideModalEl.hidden = true;
}

function confirmAndStartSlide() {
  const chosen = pendingActivity;
  closeSlideConfirm();
  if (chosen === 'loot') {
    startLootExpedition();
  } else {
    startMinigame();
  }
}

// Starter en ny 20-sekunders runde i 3D-vannsklien med action-musikk
function startMinigame() {
  if (roundActive) return;

  if (!nearSlidePortal) {
    setStatus('Gå bort til 🌊 Vannsklie-portalen (merket med S på kartet) for å kjøre vannsklien!');
    audio.playSfx('click');
    return;
  }

  if (cooldownLeft > 0) {
    setStatus(`Liten pause – neste runde er klar om ${cooldownLeft} sek.`);
    return;
  }

  audio.unlock();
  if (menuOpen) closeMenuModal();
  if (characterOpen) closeCharacterModal();
  if (marketOpen) closeMarket();
  if (chatOpen) closeChat();
  fishing.cancel();

  pressedKeys.clear();
  updateMovement();

  roundActive = true;
  activeRealm = 'slide';
  slideHits = 0;
  slideRemainingMeters = 115;
  timeLeft = ROUND_SECONDS;
  roundScore = 0;
  roundWood = 0;
  roundStone = 0;
  roundCopper = 0;
  roundCoins = 0;
  roundChests = 0;
  roundXp = 0;
  roundQuestItems = [];
  roundLeveledUp = false;

  slideOverlayEl.hidden = false;
  slideComboEl.textContent = '1×';
  slideComboEl.style.background = '';
  audio.setMusicMode('action');
  slideGame.start({ appearance: state.player.appearance });

  setStatus('3D-vannsklie! Kom deg i mål! Krasj gir -2 poeng.');
  render();
}

// Oppdaterer minikartet (jevne ~16 FPS for høy ytelse!), multiplayer og hvilket område du står i
let lastMinimapDrawAt = 0;
let lastZoneText = '';
let lastObjectiveText = '';
let lastMobileLabel = '';
let lastMobileReady = null;
let lastMobileBite = null;

let lastPresencePushAt = 0;
let lastLootMapDrawAt = 0;
let lastWorldPaused = false;

function updateHudLoop() {
  const now = performance.now();
  const shouldPauseWorld = Boolean(activeRealm);
  if (shouldPauseWorld !== lastWorldPaused && typeof world.setPaused === 'function') {
    lastWorldPaused = shouldPauseWorld;
    world.setPaused(shouldPauseWorld);
  }
  // Ikke bruk CPU på skjult minimap, NPC-søk eller hyppig nettverkssynk mens du spiller Bomberman 2D!
  if (activeRealm === 'bomber') {
    if (now - lastPresencePushAt >= 2000) {
      lastPresencePushAt = now;
      updateLocalPresence({
        displayName: state.player.displayName || 'Gjest',
        x: 44.5,
        z: 13.5,
        rotY: 0,
        zoneId: 'village',
        isOnProperty: false,
        plotHostId: null,
        inMinigame: true,
        realm: 'bomber',
        districtId: null,
        level: state.player.level ?? 1,
        cabinLevel: getCabin().level,
        decor: getPropertyDecor(),
        coins: state.player.coins ?? 0,
        bomberKills: getViralStats().totalKills || 0,
        bomberBricks: getViralStats().totalBricks || 0,
        bomberRound: getViralStats().bestRound || 1,
        country: detectRoughCountry(),
        ageGroup: state.player.ageGroup || 'ukjent',
        isRegistered: Boolean(getAuthUser()),
        appearance: state.player.appearance,
        equipped: getEquipped(),
      });
    }
    setTimeout(updateHudLoop, 400);
    return;
  }
  const snapshot = world.getWorldSnapshot();
  const npcStatuses = getNpcStatusMap();
  const activeObjective = getActiveNpcObjective();
  const targetPortalDistrictId =
    !activeRealm && activeObjective && activeObjective.kind === 'active'
      ? activeObjective.district.id
      : null;

  if (now - lastMinimapDrawAt >= 62) {
    lastMinimapDrawAt = now;
    minimap.draw({
      ...snapshot,
      season: activeHolidayInfo.season,
      islandUnlocked: hasIslandPass(),
      npcStatuses,
      targetPortalDistrictId,
      remotePlayers: remotePlayersList,
    });
  }

  if (now - lastPresencePushAt >= 90) {
    lastPresencePushAt = now;
    updateLocalPresence({
      displayName: state.player.displayName || 'Gjest',
      x: snapshot.playerX,
      z: snapshot.playerZ,
      rotY: snapshot.playerRotY || 0,
      zoneId: snapshot.zone.id,
      isOnProperty: snapshot.isOnProperty || Boolean(visitingPlot),
      plotHostId: getMyPlotHostId(),
      inMinigame: Boolean(activeRealm),
      realm: activeRealm,
      districtId: activeRealm === 'loot' ? selectedDistrictId : null,
      level: state.player.level ?? 1,
      cabinLevel: getCabin().level,
      decor: getPropertyDecor(),
      coins: state.player.coins ?? 0,
      country: detectRoughCountry(),
      ageGroup: state.player.ageGroup || 'ukjent',
      isRegistered: Boolean(getAuthUser()),
      appearance: state.player.appearance,
      equipped: getEquipped(),
    });
  }
  recordLocalAndRemoteAdminStats();

  const activeLootQuestCount = getActiveQuestItemIds().length;
  if (lootQuestBadgeEl) {
    const shouldHide = activeLootQuestCount === 0;
    if (lootQuestBadgeEl.hidden !== shouldHide) lootQuestBadgeEl.hidden = shouldHide;
    const countStr = String(activeLootQuestCount);
    if (lootQuestBadgeEl.textContent !== countStr) lootQuestBadgeEl.textContent = countStr;
  }
  if (minimapObjectiveEl) {
    if (!activeRealm && activeObjective) {
      if (minimapObjectiveEl.hidden) minimapObjectiveEl.hidden = false;
      if (lastObjectiveText !== activeObjective.text) {
        lastObjectiveText = activeObjective.text;
        minimapObjectiveEl.textContent = activeObjective.text;
      }
      minimapObjectiveEl.classList.toggle('is-ready', activeObjective.kind === 'ready');
    } else if (!minimapObjectiveEl.hidden) {
      minimapObjectiveEl.hidden = true;
    }
  }

  const propertyChanged = snapshot.isOnProperty !== isOnProperty;
  const marketChanged = snapshot.nearMarket !== nearMarket;
  const gearChanged = snapshot.nearGearShop !== nearGearShop;
  const casinoChanged = snapshot.nearCasino !== nearCasino;
  const arcadeChanged = snapshot.nearArcade !== nearArcade;
  const townHallChanged = Boolean(snapshot.nearTownHall) !== nearTownHall;
  const fishingChanged = snapshot.nearFishing !== nearFishing;
  const mainlandFerryChanged = Boolean(snapshot.nearMainlandFerry) !== nearMainlandFerry;
  const islandFerryChanged = Boolean(snapshot.nearIslandFerry) !== nearIslandFerry;
  const prevPortalId = nearPortal ? nearPortal.id : null;
  const nextPortalId = snapshot.nearPortal ? snapshot.nearPortal.id : null;
  const prevSlidePortal = nearSlidePortal;
  const nextSlidePortal = Boolean(snapshot.nearSlidePortal);
  const prevCannonPortal = nearCannonPortal;
  const nextCannonPortal = Boolean(snapshot.nearCannonPortal);
  const prevGokartPortal = nearGokartPortal;
  const nextGokartPortal = Boolean(snapshot.nearGokartPortal);
  const prevEscapePortal = nearEscapePortal;
  const nextEscapePortal = Boolean(snapshot.nearEscapePortal);
  const prevJunglePortal = nearJunglePortal;
  const nextJunglePortal = Boolean(snapshot.nearJunglePortal);
  const prevBomberPortal = nearBomberPortal;
  const nextBomberPortal = Boolean(snapshot.nearBomberPortal);
  const prevNpcId = nearNpc ? nearNpc.id : null;
  const nextNpcId = snapshot.nearNpc ? snapshot.nearNpc.id : null;
  isOnProperty = snapshot.isOnProperty;
  nearMarket = snapshot.nearMarket;
  nearGearShop = snapshot.nearGearShop;
  nearCasino = snapshot.nearCasino;
  nearArcade = snapshot.nearArcade;
  nearTownHall = Boolean(snapshot.nearTownHall);
  nearFishing = snapshot.nearFishing;
  nearMainlandFerry = Boolean(snapshot.nearMainlandFerry);
  nearIslandFerry = Boolean(snapshot.nearIslandFerry);
  onIsland = Boolean(snapshot.onIsland);
  ferryActive = Boolean(snapshot.ferryActive);
  nearPortal = snapshot.nearPortal;
  nearSlidePortal = nextSlidePortal;
  nearCannonPortal = nextCannonPortal;
  nearGokartPortal = nextGokartPortal;
  nearEscapePortal = nextEscapePortal;
  nearJunglePortal = nextJunglePortal;
  nearBomberPortal = nextBomberPortal;
  nearNpc = snapshot.nearNpc;

  if (!nearFishing && fishing.getState() !== 'idle') {
    fishing.cancel();
  }

  if (propertyChanged) {
    world.syncRemotePlayers(remotePlayersList, getMyPlotHostId());
    updatePlotPresenceBanner();
  }


  if (activeRealm === 'mall') {
    zoneNameEl.textContent = '🛍️ Kjøpesenteret';
    if (mallCoinsCountEl) mallCoinsCountEl.textContent = String(state.player.coins ?? 0);
    const ms = mallWorld.getSnapshot();
    const prevStoreId = nearMallStore ? nearMallStore.id : null;
    const nextStoreId = ms.nearStore ? ms.nearStore.id : null;
    nearMallStore = ms.nearStore;
    nearMallExit = Boolean(ms.nearExit);
    if (mallNearLabelEl) {
      mallNearLabelEl.textContent = nearMallStore
        ? `${nearMallStore.icon} ${nearMallStore.name}`
        : nearMallExit
          ? '🚪 Ut til byen'
          : 'Gå til en butikk';
    }
    if (nextStoreId && nextStoreId !== prevStoreId && !gearShopOpen) {
      setStatus(`${nearMallStore.icon} ${nearMallStore.name}! Trykk Enter / Space eller klikk for å handle.`);
    }
  } else if (activeRealm === 'loot') {
    zoneNameEl.textContent = getDistrictById(selectedDistrictId).name;
    const snap = lootWorld.getSnapshot();
    if (lootRemainingEl) {
      lootRemainingEl.textContent = snap.remainingCount;
    }
    if (lootObjectiveEl) {
      const questItemOnMap = snap.items.find((it) => QUEST_ITEMS[it.type]);
      if (questItemOnMap) {
        const meta = QUEST_ITEMS[questItemOnMap.type];
        lootObjectiveEl.hidden = false;
        lootObjectiveEl.textContent = t('objFollowArrow', { icon: meta.icon, item: t(`item_${meta.id}`) });
      } else if (activeObjective && activeObjective.kind === 'ready') {
        lootObjectiveEl.hidden = false;
        lootObjectiveEl.textContent = t('objDeliverShort', { npc: activeObjective.npc.name });
      } else {
        lootObjectiveEl.hidden = true;
      }
    }
    if (now - lastLootMapDrawAt >= 62) {
      lastLootMapDrawAt = now;
      drawLootMap();
    }
  } else if (activeRealm === 'cannon') {
    zoneNameEl.textContent = '💣 Kanon 3D';
  } else if (activeRealm === 'gokart') {
    zoneNameEl.textContent = '🏎️ Gokart 3D';
  } else if (activeRealm === 'bomber') {
    zoneNameEl.textContent = '💥 Bomberman 2D';
  } else if (activeRealm === 'jungle') {
    zoneNameEl.textContent = '🌴 Jungel-skattejakt';
  } else if (activeRealm === 'escape-lobby') {
    zoneNameEl.textContent = '🔐 Escape Lobby';
    if (escapeNearLabelEl) {
      const prox = escapeWorld.getProximity();
      escapeNearLabelEl.textContent =
        prox?.kind === 'door'
          ? `${prox.door.icon} ${prox.door.name}`
          : prox?.kind === 'exit'
            ? '🚪 Ut til byen'
            : 'Gå til en dør';
    }
  } else if (activeRealm === 'escape') {
    zoneNameEl.textContent = activeEscapeRun ? `${activeEscapeRun.room.icon} ${activeEscapeRun.room.name}` : '🔐 Escape Room';
    if (escapeNearLabelEl) {
      const prox = escapeWorld.getProximity();
      escapeNearLabelEl.textContent =
        prox?.kind === 'clue'
          ? `${prox.clue.icon} ${prox.clue.name}`
          : prox?.kind === 'station'
            ? `🔐 Lås ${prox.station.index + 1}`
            : activeEscapeRun && escapeStageIdx < activeEscapeRun.stages.length
              ? `Gå til Lås ${escapeStageIdx + 1}`
              : '🎉 Utgangen er åpen!';
    }
  } else if (activeRealm) {
    zoneNameEl.textContent = t('slideName');
  } else {
    const currentPlaceName = ferryActive
      ? '⛴️ Ferje'
      : snapshot.nearMainlandFerry
        ? 'Ferjekai · Gulløya'
        : snapshot.nearIslandFerry
          ? 'Ferjekai · Fastlandet'
          : snapshot.nearNpc
            ? snapshot.nearNpc.name
            : snapshot.nearPortal
              ? snapshot.nearPortal.name
              : snapshot.nearSlidePortal
                ? SLIDE_PORTAL.name
                : snapshot.nearCannonPortal
                  ? CANNON_PORTAL.name
                  : snapshot.nearGokartPortal
                    ? GOKART_PORTAL.name
                    : snapshot.nearEscapePortal
                      ? ESCAPE_PORTAL.name
                      : snapshot.nearJunglePortal
                        ? JUNGLE_PORTAL.name
                        : snapshot.nearBomberPortal
                          ? BOMBER_PORTAL.name
                  : snapshot.nearMarket
                  ? t('marketName')
                  : snapshot.nearGearShop
                    ? t('gearShopTitle')
                    : snapshot.nearCasino
                      ? 'Gullkasinoet'
                      : snapshot.nearArcade
                        ? 'Spillhallen'
                        : snapshot.nearTownHall
                          ? TOWN_HALL_SPOT.name
                          : snapshot.nearFishing
                          ? t('fishingSpot')
                          : snapshot.isOnProperty
                            ? t('myProperty')
                            : getZoneDisplayName(snapshot.zone.id, snapshot.zone.name);
    if (lastZoneText !== currentPlaceName) {
      lastZoneText = currentPlaceName;
      zoneNameEl.textContent = currentPlaceName;
    }

    if (mainlandFerryChanged && nearMainlandFerry && !ferryOpen && !roundActive && !ferryActive) {
      setStatus(
        hasIslandPass()
          ? '⛴️ Ferjekai til Gulløya! Trykk Enter eller Space for å seile (15 mynter).'
          : `🏝️ Ferjekai til Gulløya! Lås opp ved Nivå ${ISLAND_UNLOCK.requiredLevel} + ${ISLAND_UNLOCK.passPriceCoins} mynter.`
      );
    } else if (islandFerryChanged && nearIslandFerry && !ferryOpen && !roundActive && !ferryActive) {
      setStatus('⛴️ Ferjekai tilbake til fastlandet (Gratis)! Trykk Enter eller Space.');
    } else if (nextNpcId && nextNpcId !== prevNpcId && !npcOpen && !roundActive) {
      setStatus(`${nearNpc.icon} ${nearNpc.name}! Trykk Enter eller Space for å prate.`);
    } else if (nextPortalId && nextPortalId !== prevPortalId && !confirmSlideOpen && !roundActive) {
      setStatus(t('portalNearMsg', { icon: nearPortal.icon, name: nearPortal.name }));
    } else if (nextSlidePortal && !prevSlidePortal && !confirmSlideOpen && !roundActive) {
      setStatus('🌊 Vannsklie-portalen! Trykk Enter eller Space for å kjøre til mållinjen!');
    } else if (nextCannonPortal && !prevCannonPortal && !confirmSlideOpen && !roundActive) {
      setStatus('💣 Kanon-portalen! Trykk Enter eller Space for å starte Kanon 3D-duell!');
    } else if (nextGokartPortal && !prevGokartPortal && !confirmSlideOpen && !roundActive) {
      setStatus('🏎️ Gokart-portalen! Trykk Enter eller Space for å kjøre Gokart 3D!');
    } else if (nextEscapePortal && !prevEscapePortal && !confirmSlideOpen && !roundActive) {
      setStatus('🔐 Escape Room-portalen! Trykk Enter eller Space for å løse adaptive gåter!');
    } else if (nextJunglePortal && !prevJunglePortal && !confirmSlideOpen && !roundActive) {
      setStatus('🌴 Jungel-skattejakt! Trykk Enter eller Space for å løpe hinderløype på Gulløya!');
    } else if (nextBomberPortal && !prevBomberPortal && !confirmSlideOpen && !roundActive) {
      const liveBomber = Array.isArray(remotePlayersList) ? remotePlayersList.filter((p) => p.realm === 'bomber').length : 0;
      const liveTag = liveBomber > 0 ? ` · 👥 ${liveBomber} spiller nå!` : '';
      setStatus(`💥 Bomberman 2D! Trykk Enter/Space for opptil 8 spillere (+20 🪙/kill)${liveTag}`);
    } else if (marketChanged && nearMarket && !marketOpen && !roundActive) {
      setStatus(t('msgMarketNear'));
    } else if (gearChanged && nearGearShop && !gearShopOpen && !roundActive) {
      setStatus(t('msgGearNear'));
    } else if (casinoChanged && nearCasino && !casinoOpen && !roundActive) {
      setStatus(t('casinoNearMsg'));
    } else if (arcadeChanged && nearArcade && !arcadeOpen && !roundActive) {
      setStatus('🎮 Spillhallen! Trykk Enter eller Space for enkle minispill!');
    } else if (townHallChanged && nearTownHall && !townhallOpen && !roundActive) {
      setStatus('🏛️ Rådhuset! Trykk Enter eller Space for å foreslå ideer & stemme!');
    } else if (fishingChanged && nearFishing && !roundActive && fishing.getState() === 'idle') {
      setStatus(t('msgFishingNear'));
    } else if (snapshot.zone.id !== lastZoneId) {
      lastZoneId = snapshot.zone.id;
      if (!roundActive) {
        setStatus(t('msgWelcomeZone', { zone: getZoneDisplayName(snapshot.zone.id, snapshot.zone.name) }));
      }
    }
  }

  if (propertyChanged || prevPortalId !== nextPortalId || prevSlidePortal !== nextSlidePortal || prevCannonPortal !== nextCannonPortal || prevGokartPortal !== nextGokartPortal || prevEscapePortal !== nextEscapePortal || prevJunglePortal !== nextJunglePortal || prevBomberPortal !== nextBomberPortal) {
    render();
  }

  updatePlaceInfoBubble(snapshot);

  // Oppdater mobilknappene inne i samme loop (én loop i stedet for to!)
  if (mobileControlsEl) {
    const anyModal = Boolean(getActiveModalEl() || confirmSlideOpen || chatOpen || ferryActive || activeRealm === 'slide');
    const vis = anyModal ? 'hidden' : 'visible';
    if (mobileControlsEl.style.visibility !== vis) mobileControlsEl.style.visibility = vis;
    if (anyModal && activeTouchId !== null) {
      stopTouchJoystick();
    }
  }
  if (mobileActionBtn) {
    const isBite = !activeRealm && nearFishing && fishing.getState() === 'bite';
    let label = t('mobileActionBtn');
    let ready = false;
    if (activeRealm === 'loot') {
      label = 'Loote';
      ready = true;
    } else if (activeRealm === 'mall') {
      label = nearMallStore ? 'Åpne' : nearMallExit ? 'Ut' : 'Butikk';
      ready = Boolean(nearMallStore || nearMallExit);
    } else if (activeRealm === 'escape-lobby') {
      const prox = escapeWorld.getProximity();
      label = prox?.kind === 'door' ? 'Åpne' : prox?.kind === 'exit' ? 'Ut' : 'Dør';
      ready = Boolean(prox);
    } else if (activeRealm === 'escape') {
      const prox = escapeWorld.getProximity();
      label = prox?.kind === 'clue' ? 'Undersøk' : prox?.kind === 'station' ? 'Lås' : 'Gåte';
      ready = !escapePuzzleOpen && Boolean(prox);
    } else if (isBite) {
      label = 'NAPP!';
      ready = true;
    } else if (nearNpc) {
      label = 'Prat';
      ready = true;
    } else if (nearMainlandFerry || nearIslandFerry) {
      label = 'Ferje';
      ready = true;
    } else if (activeRealm === 'bomber') {
      label = 'Bombe';
      ready = true;
    } else if (activeRealm === 'jungle') {
      label = 'Hopp';
      ready = true;
    } else if (nearPortal || nearSlidePortal || nearCannonPortal || nearGokartPortal || nearEscapePortal || nearJunglePortal || nearBomberPortal) {
      label = 'Gå inn';
      ready = true;
    } else if (nearMarket || nearGearShop || nearCasino || nearArcade || nearTownHall) {
      label = 'Åpne';
      ready = true;
    } else if (nearFishing) {
      label = 'Fisk';
      ready = true;
    } else if (isOnProperty && !upgradeBtn.disabled) {
      label = 'Bygg';
      ready = true;
    }
    if (label !== lastMobileLabel) {
      lastMobileLabel = label;
      mobileActionBtn.textContent = label;
    }
    if (isBite !== lastMobileBite) {
      lastMobileBite = isBite;
      mobileActionBtn.classList.toggle('is-bite', isBite);
    }
    const showReady = ready && !isBite;
    if (showReady !== lastMobileReady) {
      lastMobileReady = showReady;
      mobileActionBtn.classList.toggle('is-ready', showReady);
      mobileActionBtn.classList.toggle('is-dim', !ready && !isBite);
    }
  }
  if (mobileChatBtn) {
    const hideChat = activeRealm === 'slide';
    if (mobileChatBtn.hidden !== hideChat) mobileChatBtn.hidden = hideChat;
    mobileChatBtn.classList.toggle('is-dim', !activeRealm && isOnProperty);
  }

  requestAnimationFrame(updateHudLoop);
}

function openExitLootConfirm() {
  if (!roundActive || activeRealm !== 'loot' || confirmExitLootOpen) return;
  if (chatOpen) closeChat();
  pressedKeys.clear();
  lootWorld.setMovement(0, 0);
  confirmExitLootOpen = true;
  const mobileNow = document.body.classList.contains('is-mobile');
  cancelExitLootBtn.textContent = mobileNow ? t('exitLootStayMobile') : t('exitLootStay');
  confirmExitLootBtn.textContent = mobileNow ? t('exitLootGoMobile') : t('exitLootGo');
  confirmExitLootModalEl.hidden = false;
  audio.playSfx('click');
  focusFirstInModal(confirmExitLootModalEl, cancelExitLootBtn);
}

function closeExitLootConfirm() {
  confirmExitLootOpen = false;
  confirmExitLootModalEl.hidden = true;
}

function getActiveModalEl() {
  if (animalNameOpen) return animalNameModalEl;
  if (confirmExitLootOpen) return confirmExitLootModalEl;
  if (adminOpen) return adminModalEl;
  if (townhallOpen) return townhallModalEl;
  if (inviteModalOpen) return inviteModalEl;
  if (friendReqOpen) return friendReqModalEl;
  if (cannonBetOpen) return cannonBetModalEl;
  if (cannonInviteOpen) return cannonInviteModalEl;
  if (kartBetOpen) return kartBetModalEl;
  if (kartInviteOpen) return kartInviteModalEl;
  if (escapeSetupOpen) return escapeSetupModalEl;
  if (escapeInviteOpen) return escapeInviteModalEl;
  if (jungleSetupOpen) return jungleSetupModalEl;
  if (jungleInviteOpen) return jungleInviteModalEl;
  if (bomberSetupOpen) return bomberSetupModalEl;
  if (bomberInviteOpen) return bomberInviteModalEl;
  if (typeof viralModalOpen !== 'undefined' && viralModalOpen) return document.getElementById('viral-modal');
  if (authOpen) return authModalEl;
  if (arcadeOpen) return arcadeModalEl;
  if (slideSummaryOpen) return slideSummaryModalEl;
  if (questNoticeOpen) return questNoticeModalEl;
  if (playersModalOpen) return playersModalEl;
  if (friendsModalOpen) return friendsModalEl;
  if (casinoOpen) return casinoModalEl;
  if (fishModalOpen) return fishModalEl;
  if (lootSummaryOpen) return lootSummaryModalEl;
  if (ferryOpen) return ferryModalEl;
  if (petModalOpen) return petModalEl;
  if (npcOpen) return npcModalEl;
  if (marketOpen) return marketModalEl;
  if (gearShopOpen) return gearShopModalEl;
  if (questsOpen) return questsModalEl;
  if (decorOpen) return decorModalEl;
  if (characterOpen) return characterModalEl;
  if (menuOpen) return menuModalEl;
  return null;
}

function getModalFocusable(modalEl) {
  if (!modalEl) return [];
  return Array.from(
    modalEl.querySelectorAll('button:not(:disabled), select:not(:disabled), input:not(:disabled)')
  );
}

function focusFirstInModal(modalEl, preferredEl = null) {
  requestAnimationFrame(() => {
    if (!modalEl || modalEl.hidden) return;
    if (preferredEl && !preferredEl.disabled) {
      preferredEl.focus();
      return;
    }
    const items = getModalFocusable(modalEl);
    const primary = items.find((el) => !el.classList.contains('close-btn')) || items[0];
    if (primary) primary.focus();
  });
}

function moveFocusInModal(modalEl, step) {
  const items = getModalFocusable(modalEl);
  if (items.length === 0) return;
  const currentIdx = items.indexOf(document.activeElement);
  const nextIdx =
    currentIdx === -1
      ? step > 0
        ? 0
        : items.length - 1
      : (currentIdx + step + items.length) % items.length;
  items[nextIdx].focus();
}

function tryInteractNearby() {
  // Sjekk først om du står rett ved en hemmelig skattekiste
  const surprise = world.collectNearestSurprise();
  if (surprise) {
    handleSurpriseFound(surprise);
    return true;
  }

  // Sjekk om du står ved en person i byen for å prate/levere oppdrag
  if (!roundActive && nearNpc) {
    openNpcModal(nearNpc);
    return true;
  }

  // Sjekk om du står ved Byttemarkedet eller Utstyrsbutikken på torget
  if (!roundActive && nearMarket) {
    openMarket();
    return true;
  }

  if (!roundActive && nearGearShop) {
    openMall3D();
    return true;
  }

  if (!roundActive && nearCasino) {
    openCasino();
    return true;
  }

  if (!roundActive && nearArcade) {
    openArcade();
    return true;
  }

  if (!roundActive && nearTownHall) {
    openTownHall();
    return true;
  }

  if (!roundActive && !ferryActive && nearMainlandFerry) {
    openFerryModal('mainland');
    return true;
  }

  if (!roundActive && !ferryActive && nearIslandFerry) {
    openFerryModal('island');
    return true;
  }

  if (!roundActive && nearPortal) {
    openActivityConfirm('loot', nearPortal);
    return true;
  }

  if (!roundActive && nearSlidePortal) {
    openActivityConfirm('slide');
    return true;
  }

  if (!roundActive && nearCannonPortal) {
    openCannonBetModal({ mode: 'bot' });
    return true;
  }

  if (!roundActive && nearGokartPortal) {
    openKartBetModal({ mode: 'bot' });
    return true;
  }

  if (!roundActive && nearEscapePortal) {
    openEscapeLobby3D();
    return true;
  }

  if (!roundActive && nearJunglePortal) {
    openJungleSetupModal({ mode: 'solo' });
    return true;
  }

  if (!roundActive && nearBomberPortal) {
    openBomberSetupModal();
    return true;
  }

  // Sjekk om du står på bryggen i Byparken for å fiske
  if (!roundActive && nearFishing) {
    audio.unlock();
    fishing.interact();
    return true;
  }

  return false;
}

function isEnterKey(event) {
  return event.code === 'Enter' || event.key === 'Enter';
}

// Tastaturstyring (piltaster + WASD + Space + Enter for handling/menyer/chat + Escape)
window.addEventListener('keydown', (event) => {
  if (chatOpen) {
    if (event.code === 'Escape' || event.key === 'Escape') {
      event.preventDefault();
      closeChat();
    }
    return;
  }

  if (activeRealm === 'bomber') {
    const typingBomberChat = document.activeElement === bomberChatInputEl;
    if (typingBomberChat) {
      if (event.code === 'Escape' || event.key === 'Escape') {
        event.preventDefault();
        bomberChatInputEl.blur();
      }
      return;
    }
    if ((event.code === 'Escape' || event.key === 'Escape') && !event.repeat) {
      event.preventDefault();
      bomberGame.setSpaceHeld(false);
      closeBomberMatch(true);
      return;
    }
    if (isEnterKey(event) && !event.repeat && bomberChatInputEl) {
      event.preventDefault();
      pressedKeys.clear();
      clearBomberMoveStacks();
      bomberGame.setSpaceHeld(false);
      bomberGame.setMovement(0, 0);
      bomberChatInputEl.focus();
      return;
    }
    const emoteMap = { Digit1: '😂', Digit2: '😱', Digit3: '🔥', Digit4: 'GG' };
    if (emoteMap[event.code] && !event.repeat) {
      event.preventDefault();
      sendBomberEmote(emoteMap[event.code]);
      return;
    }
    const isMove =
      event.code === 'ArrowUp' ||
      event.code === 'ArrowDown' ||
      event.code === 'ArrowLeft' ||
      event.code === 'ArrowRight' ||
      event.code === 'KeyW' ||
      event.code === 'KeyA' ||
      event.code === 'KeyS' ||
      event.code === 'KeyD';
    if (isMove) {
      event.preventDefault();
      if (event.repeat && pressedKeys.has(event.code)) return;
      pressedKeys.add(event.code);
      pushBomberKey(event.code);
      syncBomberMove();
      return;
    }
    if (event.code === 'Space') {
      event.preventDefault();
      if (bomberGame.isWaitingRespawn()) {
        if (!event.repeat) {
          if (bomberGame.getRespawnWaitSec() > 0) {
            showBomberToast(`⏳ Vent ${Math.ceil(bomberGame.getRespawnWaitSec())} sek før du kan starte på nytt!`, 1000);
          } else {
            bomberGame.respawnLocal();
            if (bomberDropBtn) bomberDropBtn.textContent = '💥 BOMBE';
            showBomberToast('↻ Startet på ny plass! Pass deg for bombene!', 1800);
          }
        }
      } else {
        bomberGame.setSpaceHeld(true);
        if (!event.repeat) bomberGame.dropLocalBomb();
      }
      return;
    }
    return;
  }

  if (confirmExitLootOpen) {
    if (event.code === 'ArrowLeft' || event.code === 'ArrowRight' || event.code === 'KeyA' || event.code === 'KeyD') {
      event.preventDefault();
      moveFocusInModal(confirmExitLootModalEl, event.code === 'ArrowLeft' || event.code === 'KeyA' ? -1 : 1);
    } else if (isEnterKey(event) && !event.repeat) {
      event.preventDefault();
      if (document.activeElement === cancelExitLootBtn) {
        closeExitLootConfirm();
      } else {
        closeExitLootConfirm();
        endLootExpedition();
      }
    } else if (event.code === 'Escape' || event.key === 'Escape') {
      event.preventDefault();
      closeExitLootConfirm();
    }
    return;
  }

  if (confirmSlideOpen) {
    if (isEnterKey(event) && !event.repeat) {
      event.preventDefault();
      confirmAndStartSlide();
    } else if (event.code === 'Escape' || event.key === 'Escape') {
      event.preventDefault();
      closeSlideConfirm();
    }
    return;
  }

  if (event.code === 'Escape' && cannonBetOpen) {
    event.preventDefault();
    closeCannonBetModal();
    return;
  }

  if (event.code === 'Escape' && cannonInviteOpen) {
    event.preventDefault();
    const inv = pendingCannonInvite;
    cannonInviteOpen = false;
    pendingCannonInvite = null;
    cannonInviteModalEl.hidden = true;
    if (inv) {
      broadcastCannonEvent({
        kind: 'decline',
        targetPlayerId: inv.fromPlayerId,
        duelId: inv.duelId,
        fromName: sanitizeDisplayName(state.player.displayName, 'Spiller'),
      });
    }
    return;
  }

  if (event.code === 'Escape' && kartBetOpen) {
    event.preventDefault();
    closeKartBetModal();
    return;
  }

  if (event.code === 'Escape' && escapeSetupOpen) {
    event.preventDefault();
    closeEscapeSetupModal();
    return;
  }

  if (event.code === 'Escape' && escapeInviteOpen) {
    event.preventDefault();
    escapeInviteOpen = false;
    pendingEscapeInvite = null;
    if (escapeInviteModalEl) escapeInviteModalEl.hidden = true;
    return;
  }

  if (event.code === 'Escape' && jungleSetupOpen) {
    event.preventDefault();
    closeJungleSetupModal();
    return;
  }

  if (event.code === 'Escape' && jungleInviteOpen) {
    event.preventDefault();
    jungleInviteOpen = false;
    pendingJungleInvite = null;
    if (jungleInviteModalEl) jungleInviteModalEl.hidden = true;
    return;
  }

  if (event.code === 'Escape' && bomberSetupOpen) {
    event.preventDefault();
    closeBomberSetupModal();
    return;
  }

  if (event.code === 'Escape' && bomberInviteOpen) {
    event.preventDefault();
    bomberInviteOpen = false;
    pendingBomberInvite = null;
    if (bomberInviteModalEl) bomberInviteModalEl.hidden = true;
    return;
  }
  if (event.code === 'Escape' && typeof viralModalOpen !== 'undefined' && viralModalOpen) {
    event.preventDefault();
    closeViralModal();
    return;
  }

  if (event.code === 'Escape' && kartInviteOpen) {
    event.preventDefault();
    const inv = pendingKartInvite;
    kartInviteOpen = false;
    pendingKartInvite = null;
    if (kartInviteModalEl) kartInviteModalEl.hidden = true;
    if (inv) {
      broadcastKartEvent({
        kind: 'decline',
        targetPlayerId: inv.fromPlayerId,
        raceId: inv.raceId,
        fromName: sanitizeDisplayName(state.player.displayName, 'Spiller'),
      });
    }
    return;
  }

  if (event.code === 'Escape' && friendReqOpen) {
    event.preventDefault();
    const req = pendingFriendRequest;
    friendReqOpen = false;
    pendingFriendRequest = null;
    if (friendReqModalEl) friendReqModalEl.hidden = true;
    if (req) {
      broadcastFriendEvent({
        kind: 'decline',
        targetPlayerId: req.fromPlayerId,
        fromName: sanitizeDisplayName(state.player.displayName, 'Spiller'),
      });
    }
    return;
  }

  if (event.code === 'Escape' && inviteModalOpen) {
    event.preventDefault();
    closePlotInviteModal();
    return;
  }

  if (event.code === 'Escape' && adminOpen) {
    event.preventDefault();
    closeAdminPanel();
    return;
  }

  if (event.code === 'Escape' && decorMovingId) {
    event.preventDefault();
    stopDecorMoveMode();
    return;
  }

  if (event.code === 'Escape' && townhallOpen) {
    event.preventDefault();
    closeTownHall();
    return;
  }

  if (event.code === 'Escape' && authOpen) {
    event.preventDefault();
    closeAuthModal();
    return;
  }

  if (event.code === 'Escape' && arcadeOpen) {
    event.preventDefault();
    closeArcade();
    return;
  }

  if (event.code === 'Escape' && slideSummaryOpen) {
    event.preventDefault();
    closeSlideSummaryModal();
    return;
  }

  if (event.code === 'Escape' && questNoticeOpen) {
    event.preventDefault();
    closeQuestNotice();
    return;
  }

  if (event.code === 'Escape' && playersModalOpen) {
    event.preventDefault();
    closePlayersModal();
    return;
  }

  if (event.code === 'Escape' && friendsModalOpen) {
    event.preventDefault();
    closeFriendsModal();
    return;
  }

  if (event.code === 'Escape' && casinoOpen) {
    event.preventDefault();
    closeCasino();
    return;
  }

  if (event.code === 'Escape' && fishModalOpen) {
    event.preventDefault();
    closeFishModal();
    return;
  }

  if (event.code === 'Escape' && lootSummaryOpen) {
    event.preventDefault();
    closeLootSummaryModal();
    return;
  }

  if (event.code === 'Escape' && ferryOpen) {
    event.preventDefault();
    closeFerryModal();
    return;
  }

  if (event.code === 'Escape' && petModalOpen) {
    event.preventDefault();
    closePetModal(petModalMode === 'unlock');
    return;
  }

  if (event.code === 'Escape' && questsOpen) {
    event.preventDefault();
    closeQuestsModal();
    return;
  }

  if (event.code === 'Escape' && menuOpen) {
    event.preventDefault();
    closeMenuModal();
    return;
  }

  if (event.code === 'Escape' && npcOpen) {
    event.preventDefault();
    closeNpcModal();
    return;
  }

  if (event.code === 'Escape' && decorOpen) {
    event.preventDefault();
    closeDecorModal();
    return;
  }

  if (event.code === 'Escape' && characterOpen) {
    event.preventDefault();
    closeCharacterModal();
    return;
  }

  if (event.code === 'Escape' && gearShopOpen) {
    event.preventDefault();
  
  if (activeRealm === 'mall') {
      closeGearShop();
    } else if (mallView !== 'hall') {
      mallView = 'hall';
      renderGearShop();
      focusFirstInModal(gearShopModalEl);
    } else {
      closeGearShop();
    }
    return;
  }

  if (event.code === 'Escape' && marketOpen) {
    event.preventDefault();
    closeMarket();
    return;
  }

  const activeModal = getActiveModalEl();
  if (activeModal) {
    const activeEl = document.activeElement;
    const inSelect = activeEl && activeEl.tagName === 'SELECT';
    const inRange = activeEl && activeEl.tagName === 'INPUT' && activeEl.type === 'range';

    if (!inSelect && !inRange) {
      if (event.code === 'ArrowDown' || event.code === 'ArrowRight') {
        event.preventDefault();
        moveFocusInModal(activeModal, 1);
        return;
      }
      if (event.code === 'ArrowUp' || event.code === 'ArrowLeft') {
        event.preventDefault();
        moveFocusInModal(activeModal, -1);
        return;
      }
    }

    if (event.code === 'Space' && !event.repeat && fishModalOpen) {
      event.preventDefault();
      closeFishModal();
      return;
    }

    if (isEnterKey(event) && !event.repeat) {
      if (npcOpen) {
        event.preventDefault();
        if (activeEl === closeNpcBtn) {
          closeNpcModal();
        } else if (!npcActionBtn.disabled) {
          handleNpcAction();
        } else {
          closeNpcModal();
        }
        return;
      }

      if (activeEl && activeModal.contains(activeEl) && activeEl.tagName === 'BUTTON' && !activeEl.disabled) {
        event.preventDefault();
        activeEl.click();
        return;
      }

      if (activeEl && activeModal.contains(activeEl) && activeEl.tagName === 'INPUT' && activeEl.type === 'checkbox') {
        event.preventDefault();
        activeEl.click();
        return;
      }

      if (questsOpen) {
        event.preventDefault();
        const quests = ensureQuests();
        const readyIdx = quests.findIndex((q) => {
          const def = getQuestDefinition(q.id);
          return def && q.progress >= def.target;
        });
        if (readyIdx >= 0) {
          claimQuestReward(readyIdx);
        } else {
          closeQuestsModal();
        }
        return;
      }

      if (menuOpen) {
        event.preventDefault();
        closeMenuModal();
        return;
      }

      event.preventDefault();
      focusFirstInModal(activeModal);
    }
    return;
  }


  if (activeRealm === 'cannon') {
    if (event.code === 'ArrowLeft' || event.code === 'KeyA' || event.code === 'ArrowRight' || event.code === 'KeyD') {
      event.preventDefault();
      pressedKeys.add(event.code);
      syncCannonMoveDir();
    } else if ((event.code === 'Space' || event.code === 'ArrowUp' || isEnterKey(event)) && !event.repeat) {
      event.preventDefault();
      cannonGame.fire();
    } else if ((event.code === 'Escape' || event.key === 'Escape') && !event.repeat) {
      event.preventDefault();
      closeCannonDuel(true);
    }
    return;
  }
  if (activeRealm === 'gokart') {
    if (event.code === 'ArrowLeft' || event.code === 'KeyA' || event.code === 'ArrowRight' || event.code === 'KeyD' || event.code === 'ArrowUp' || event.code === 'KeyW' || event.code === 'ArrowDown' || event.code === 'KeyS') {
      event.preventDefault();
      pressedKeys.add(event.code);
      syncKartControls();
    } else if ((event.code === 'Space' || isEnterKey(event)) && !event.repeat) {
      event.preventDefault();
      kartGame.triggerBoost();
    } else if ((event.code === 'Escape' || event.key === 'Escape') && !event.repeat) {
      event.preventDefault();
      closeKartRace(true);
    }
    return;
  }
  if (activeRealm === 'jungle') {
    if ((event.code === 'Escape' || event.key === 'Escape') && !event.repeat) {
      event.preventDefault();
      closeJungleRun(true);
      return;
    }
    const emoteMap = { Digit1: '😂', Digit2: '😱', Digit3: '🔥', Digit4: 'GG' };
    if (emoteMap[event.code] && !event.repeat) {
      event.preventDefault();
      sendBomberEmote(emoteMap[event.code]);
      return;
    }
    const isMove =
      event.code === 'ArrowUp' ||
      event.code === 'ArrowDown' ||
      event.code === 'ArrowLeft' ||
      event.code === 'ArrowRight' ||
      event.code === 'KeyW' ||
      event.code === 'KeyA' ||
      event.code === 'KeyS' ||
      event.code === 'KeyD';
    if (isMove) {
      event.preventDefault();
      pressedKeys.add(event.code);
      syncJungleMove();
      return;
    }
    if (event.code === 'Space' && !event.repeat) {
      event.preventDefault();
      jungleGame.jump();
      return;
    }
    return;
  }
  if (activeRealm === 'escape-lobby' || activeRealm === 'escape') {
    if ((event.code === 'Escape' || event.key === 'Escape') && !event.repeat) {
      event.preventDefault();
      if (escapePuzzleOpen) {
        closeEscapePuzzle();
      } else if (activeRealm === 'escape') {
        closeEscapeRun(true, true);
      } else {
        closeEscapeLobby3D();
      }
      return;
    }
    if (escapePuzzleOpen) return;
    const emoteMap = { Digit1: '😂', Digit2: '😱', Digit3: '🔥', Digit4: 'GG' };
    if (emoteMap[event.code] && !event.repeat) {
      event.preventDefault();
      sendBomberEmote(emoteMap[event.code]);
      return;
    }
    const isMove =
      event.code === 'ArrowUp' ||
      event.code === 'ArrowDown' ||
      event.code === 'ArrowLeft' ||
      event.code === 'ArrowRight' ||
      event.code === 'KeyW' ||
      event.code === 'KeyA' ||
      event.code === 'KeyS' ||
      event.code === 'KeyD';
    if (isMove) {
      event.preventDefault();
      pressedKeys.add(event.code);
      syncEscapeMove();
      return;
    }
    if ((event.code === 'Space' || isEnterKey(event)) && !event.repeat) {
      event.preventDefault();
      triggerEscapeInteract();
      return;
    }
    return;
  }
  if (activeRealm === 'mall') {
    const emoteMap = { Digit1: '😂', Digit2: '😱', Digit3: '🔥', Digit4: 'GG' };
    if (emoteMap[event.code] && !event.repeat) {
      event.preventDefault();
      sendBomberEmote(emoteMap[event.code]);
      return;
    }
    const isMove =
      event.code === 'ArrowUp' ||
      event.code === 'ArrowDown' ||
      event.code === 'ArrowLeft' ||
      event.code === 'ArrowRight' ||
      event.code === 'KeyW' ||
      event.code === 'KeyA' ||
      event.code === 'KeyS' ||
      event.code === 'KeyD';
    if (isMove) {
      event.preventDefault();
      pressedKeys.add(event.code);
      let dx = 0;
      let dz = 0;
      if (pressedKeys.has('ArrowLeft') || pressedKeys.has('KeyA')) dx -= 1;
      if (pressedKeys.has('ArrowRight') || pressedKeys.has('KeyD')) dx += 1;
      if (pressedKeys.has('ArrowUp') || pressedKeys.has('KeyW')) dz -= 1;
      if (pressedKeys.has('ArrowDown') || pressedKeys.has('KeyS')) dz += 1;
      mallWorld.setMovement(dx, dz);
      return;
    }
    if ((event.code === 'Space' || isEnterKey(event)) && !event.repeat) {
      event.preventDefault();
      if (nearMallStore) {
        openGearShop(nearMallStore.id);
      } else if (nearMallExit) {
        closeMall3D();
      } else {
        openGearShop('hall');
      }
      return;
    }
    if ((event.code === 'Escape' || event.key === 'Escape') && !event.repeat) {
      event.preventDefault();
      closeMall3D();
      return;
    }
    return;
  }

  // Egne kontroller mens du er ute i Loot-ekspedisjonen eller 3D-vannsklien
  if (roundActive && activeRealm === 'loot') {
    const emoteMap = { Digit1: '😂', Digit2: '😱', Digit3: '🔥', Digit4: 'GG' };
    if (emoteMap[event.code] && !event.repeat) {
      event.preventDefault();
      sendBomberEmote(emoteMap[event.code]);
      return;
    }
    const isMove =
      event.code === 'ArrowUp' ||
      event.code === 'ArrowDown' ||
      event.code === 'ArrowLeft' ||
      event.code === 'ArrowRight' ||
      event.code === 'KeyW' ||
      event.code === 'KeyA' ||
      event.code === 'KeyS' ||
      event.code === 'KeyD';
    if (isMove) {
      event.preventDefault();
      pressedKeys.add(event.code);
      let dx = 0;
      let dz = 0;
      if (pressedKeys.has('ArrowLeft') || pressedKeys.has('KeyA')) dx -= 1;
      if (pressedKeys.has('ArrowRight') || pressedKeys.has('KeyD')) dx += 1;
      if (pressedKeys.has('ArrowUp') || pressedKeys.has('KeyW')) dz -= 1;
      if (pressedKeys.has('ArrowDown') || pressedKeys.has('KeyS')) dz += 1;
      lootWorld.setMovement(dx, dz);
      return;
    }
    if (event.code === 'Space' && !event.repeat) {
      event.preventDefault();
      const got = lootWorld.collectNearest();
      if (got) handleLootPickup(got);
      return;
    }
    if (isEnterKey(event) && !event.repeat) {
      event.preventDefault();
      openChat();
      return;
    }
    if ((event.code === 'Escape' || event.key === 'Escape') && !event.repeat) {
      event.preventDefault();
      openExitLootConfirm();
      return;
    }
    return;
  }

  if (roundActive) {
    if (event.repeat) return;
    if (event.code === 'ArrowLeft' || event.code === 'KeyA') {
      event.preventDefault();
      slideGame.moveLeft();
    } else if (event.code === 'ArrowRight' || event.code === 'KeyD') {
      event.preventDefault();
      slideGame.moveRight();
    } else if (
      event.code === 'ArrowUp' ||
      event.code === 'KeyW' ||
      event.code === 'Space' ||
      isEnterKey(event)
    ) {
      event.preventDefault();
      slideGame.jump();
    } else if (event.code === 'ArrowDown' || event.code === 'KeyS') {
      event.preventDefault();
      slideGame.duck();
    }
    return;
  }

  const isMoveKey =
    event.code === 'ArrowUp' ||
    event.code === 'ArrowDown' ||
    event.code === 'ArrowLeft' ||
    event.code === 'ArrowRight' ||
    event.code === 'KeyW' ||
    event.code === 'KeyA' ||
    event.code === 'KeyS' ||
    event.code === 'KeyD';

  if (isMoveKey) {
    event.preventDefault();
    pressedKeys.add(event.code);
    updateMovement();
    return;
  }

  if (isEnterKey(event)) {
    if (event.repeat) return;
    event.preventDefault();

    if (document.activeElement === upgradeBtn && !upgradeBtn.disabled) {
      upgradeCabin();
      return;
    }

    if (tryInteractNearby()) {
      return;
    }

    if (isOnProperty && !upgradeBtn.disabled) {
      upgradeCabin();
      return;
    }

    openChat();
    return;
  }

  if (event.code === 'Space') {
    if (event.repeat) return;

    if (document.activeElement === upgradeBtn && !upgradeBtn.disabled) {
      event.preventDefault();
      upgradeCabin();
      return;
    }

    event.preventDefault();

    if (tryInteractNearby()) {
      return;
    }

    if (roundActive) {
      const collected = world.collectNearestResource();
      if (collected) {
        handleCollected(collected);
      } else {
        setStatus('Gå litt nærmere et tre, en stein eller en skattekiste først.');
      }
    } else {
      openActivityConfirm('loot');
    }
  }
});

window.addEventListener('keyup', (event) => {
  if (event.code === 'Space' && activeRealm === 'bomber') {
    bomberGame.setSpaceHeld(false);
  }
  if (pressedKeys.delete(event.code)) {
    updateMovement();
    if (activeRealm === 'loot') {
      let dx = 0;
      let dz = 0;
      if (pressedKeys.has('ArrowLeft') || pressedKeys.has('KeyA')) dx -= 1;
      if (pressedKeys.has('ArrowRight') || pressedKeys.has('KeyD')) dx += 1;
      if (pressedKeys.has('ArrowUp') || pressedKeys.has('KeyW')) dz -= 1;
      if (pressedKeys.has('ArrowDown') || pressedKeys.has('KeyS')) dz += 1;
      lootWorld.setMovement(dx, dz);
    } else if (activeRealm === 'mall') {
      let dx = 0;
      let dz = 0;
      if (pressedKeys.has('ArrowLeft') || pressedKeys.has('KeyA')) dx -= 1;
      if (pressedKeys.has('ArrowRight') || pressedKeys.has('KeyD')) dx += 1;
      if (pressedKeys.has('ArrowUp') || pressedKeys.has('KeyW')) dz -= 1;
      if (pressedKeys.has('ArrowDown') || pressedKeys.has('KeyS')) dz += 1;
      mallWorld.setMovement(dx, dz);
    } else if (activeRealm === 'bomber') {
      releaseBomberKey(event.code);
      syncBomberMove();
    } else if (activeRealm === 'jungle') {
      syncJungleMove();
    } else if (activeRealm === 'escape-lobby' || activeRealm === 'escape') {
      syncEscapeMove();
    } else if (activeRealm === 'cannon') {
      syncCannonMoveDir();
    } else if (activeRealm === 'gokart') {
      syncKartControls();
    }
  }
});

function syncCannonMoveDir() {
  let dir = 0;
  if (pressedKeys.has('ArrowLeft') || pressedKeys.has('KeyA')) dir -= 1;
  if (pressedKeys.has('ArrowRight') || pressedKeys.has('KeyD')) dir += 1;
  cannonGame.setMoveDir(dir);
}

window.addEventListener('blur', () => {
  pressedKeys.clear();
  updateMovement();
  lootWorld.setMovement(0, 0);
  if (typeof escapeWorld !== 'undefined') escapeWorld.setMovement(0, 0);
  if (typeof jungleGame !== 'undefined') jungleGame.setMovement(0, 0);
  if (typeof bomberGame !== 'undefined') {
    bomberGame.setMovement(0, 0);
    bomberGame.setSpaceHeld(false);
  }
  cannonGame.setMoveDir(0);
});

// Touch- og museknapper for 2D-vannsklien
slideLeftBtn.addEventListener('pointerdown', (event) => {
  event.preventDefault();
  slideGame.moveLeft();
});
slideRightBtn.addEventListener('pointerdown', (event) => {
  event.preventDefault();
  slideGame.moveRight();
});
slideJumpBtn.addEventListener('pointerdown', (event) => {
  event.preventDefault();
  slideGame.jump();
});
slideDuckBtn.addEventListener('pointerdown', (event) => {
  event.preventDefault();
  slideGame.duck();
});

// Klikk eller trykk direkte på 3D-ressurser, skattekister eller Byttemarkedet
worldContainer.addEventListener('pointerdown', (event) => {
  if (marketOpen || gearShopOpen || casinoOpen || arcadeOpen || adminOpen || townhallOpen || animalNameOpen || authOpen || playersModalOpen || npcOpen || characterOpen || decorOpen || menuOpen || confirmSlideOpen || questsOpen || petModalOpen || ferryOpen || ferryActive || lootSummaryOpen || slideSummaryOpen || fishModalOpen || questNoticeOpen) return;
  if (decorMovingId && !activeRealm) {
    const pt = typeof world.pickPropertyPoint === 'function' ? world.pickPropertyPoint(event.clientX, event.clientY) : null;
    if (pt) {
      const positions = getPropertyDecorPositions();
      positions[decorMovingId] = { x: Math.round(pt.x * 10) / 10, z: Math.round(pt.z * 10) / 10 };
      world.setPropertyDecor(getPropertyDecor(), positions);
      world.setDecorMoveTarget(positions[decorMovingId]);
      audio.playSfx('collect');
      savePlayer(state.player);
    } else {
      setStatus('Klikk innenfor din egen tomt for å flytte gjenstanden!');
    }
    return;
  }
  const result = world.handlePointerClick(event.clientX, event.clientY);
  if (!result) return;

  if (result.ferry === 'mainland') {
    if (nearMainlandFerry) {
      openFerryModal('mainland');
    } else {
      setStatus('Gå bort til ferjekaien (⚓) øst i Hovedgaten for å ta ferjen til Gulløya!');
    }
    return;
  }

  if (result.ferry === 'island') {
    if (nearIslandFerry) {
      openFerryModal('island');
    } else {
      setStatus('Gå bort til ferjekaien (⚓) vest på Gulløya for å seile tilbake!');
    }
    return;
  }

  if (result.npc) {
    if (nearNpc && nearNpc.id === result.npc.id) {
      openNpcModal(result.npc);
    } else {
      setStatus(`Gå bort til ${result.npc.name} (${result.npc.role}) for å prate!`);
    }
    return;
  }

  if (result.market) {
    if (nearMarket) {
      openMarket();
    } else {
      setStatus('Gå bort til ⇄ Byttehandler på torget for å bytte!');
    }
    return;
  }

  if (result.gearShop) {
    if (nearGearShop) {
      openMall3D();
    } else {
      setStatus('Gå bort til 🛍️ Kjøpesenteret på torget for å gå inn!');
    }
    return;
  }

  if (result.casino) {
    if (nearCasino) {
      openCasino();
    } else {
      setStatus('Gå bort til Gullkasinoet nordvest for torget for å spille!');
    }
    return;
  }

  if (result.arcade) {
    if (nearArcade) {
      openArcade();
    } else {
      setStatus('Gå bort til Spillhallen (merket med G på kartet) for å spille!');
    }
    return;
  }

  if (result.townHall) {
    if (nearTownHall) {
      openTownHall();
    } else {
      setStatus('Gå bort til 🏛️ Rådhuset (merket med R på kartet) for å foreslå & stemme!');
    }
    return;
  }

  if (result.portal) {
    if (nearPortal && nearPortal.id === result.portal.id) {
      openActivityConfirm('loot', result.portal);
    } else {
      setStatus(`Gå bort til ${result.portal.icon} ${result.portal.name} (merket med P på kartet) for å gå inn!`);
    }
    return;
  }

  if (result.slidePortal) {
    if (nearSlidePortal) {
      openActivityConfirm('slide');
    } else {
      setStatus('Gå bort til 🌊 Vannsklie-portalen (merket med S på kartet) for å kjøre!');
    }
    return;
  }

  if (result.cannonPortal) {
    if (nearCannonPortal) {
      openCannonBetModal({ mode: 'bot' });
    } else {
      setStatus('Gå bort til 💣 Kanon-portalen (merket med 💣 på kartet) for å spille Kanon 3D!');
    }
    return;
  }

  if (result.gokartPortal) {
    if (nearGokartPortal) {
      openKartBetModal({ mode: 'bot' });
    } else {
      setStatus('Gå bort til 🏎️ Gokart-portalen (merket med 🏎️ på kartet) for å kjøre Gokart 3D!');
    }
    return;
  }

  if (result.escapePortal) {
    if (nearEscapePortal) {
      openEscapeLobby3D();
    } else {
      setStatus('Gå bort til 🔐 Escape Room-portalen (merket med 🔐 på kartet) for å spille!');
    }
    return;
  }

  if (result.junglePortal) {
    if (nearJunglePortal) {
      openJungleSetupModal({ mode: 'solo' });
    } else {
      setStatus('Ta ferjen til Gulløya og gå bort til 🌴 Jungel-skattejakt!');
    }
    return;
  }

  if (result.bomberPortal) {
    if (nearBomberPortal) {
      openBomberSetupModal();
    } else {
      setStatus('Gå bort til 💥 Bomberman-portalen (Søralléen) for opptil 8 spillere!');
    }
    return;
  }

  if (result.fishing) {
    if (nearFishing) {
      audio.unlock();
      fishing.interact();
    } else {
      setStatus('Gå ut på bryggen i Byparken for å fiske!');
    }
    return;
  }

  handleCollected(result);
});

// Knapper og skjemaer på skjermen
chatBarEl.addEventListener('submit', (event) => {
  event.preventDefault();
  submitChat();
});

closeMarketBtn.addEventListener('click', () => {
  closeMarketBtn.blur();
  closeMarket();
});

closeNpcBtn.addEventListener('click', () => {
  closeNpcBtn.blur();
  closeNpcModal();
});

npcActionBtn.addEventListener('click', () => {
  npcActionBtn.blur();
  handleNpcAction();
});

npcModalEl.addEventListener('click', (event) => {
  if (event.target === npcModalEl) {
    closeNpcModal();
  }
});

if (menuAdminBtn) {
  menuAdminBtn.hidden = true;
  menuAdminBtn.addEventListener('click', () => {
    menuAdminBtn.blur();
    if (!isAdminUser()) {
      setStatus('🔒 Admin-panelet er bare tilgjengelig for administrator.');
      return;
    }
    openAdminPanel();
  });
}

if (accountPillBtn) {
  accountPillBtn.addEventListener('click', () => {
    accountPillBtn.blur();
    openAuthModal(getAuthUser() ? 'login' : 'login');
  });
}

if (menuAuthBtn) {
  menuAuthBtn.addEventListener('click', () => {
    menuAuthBtn.blur();
    openAuthModal('login');
  });
}

if (closeAuthBtn) {
  closeAuthBtn.addEventListener('click', () => {
    closeAuthBtn.blur();
    closeAuthModal();
  });
}

if (authModalEl) {
  authModalEl.addEventListener('click', (event) => {
    if (event.target === authModalEl) closeAuthModal();
  });
}

if (authTabLoginBtn) {
  authTabLoginBtn.addEventListener('click', () => {
    authMode = 'login';
    setAuthFeedback('');
    updateAccountUI();
  });
}

if (authTabSignupBtn) {
  authTabSignupBtn.addEventListener('click', () => {
    authMode = 'signup';
    setAuthFeedback('');
    updateAccountUI();
  });
}

if (authFormEl) {
  authFormEl.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (authBusy) return;
    authBusy = true;
    setAuthFeedback('');
    updateAccountUI();

    const email = authEmailInputEl.value.trim();
    const pass = authPasswordInputEl.value;

    if (authMode === 'signup') {
      const cleanName = sanitizeDisplayName(authNameInputEl.value || state.player.displayName, 'Spiller');
      state.player.displayName = cleanName;
      await savePlayer(state.player);
      const res = await signUpWithEmail(email, pass, cleanName);
      authBusy = false;
      if (!res.ok) {
        setAuthFeedback(res.error, 'error');
      } else if (res.needsEmailConfirm) {
        setAuthFeedback(res.message, 'ok');
      } else {
        setAuthFeedback('Konto opprettet og fremgangen er lagret i skyen! 🎉', 'ok');
        setStatus('☁️ Konto opprettet! Fremgangen din synkroniseres nå mellom PC og mobil.');
        if (playerNameInputEl) playerNameInputEl.value = cleanName;
      }
      updateAccountUI();
      return;
    }

    const res = await signInWithEmail(email, pass);
    authBusy = false;
    if (!res.ok) {
      setAuthFeedback(res.error, 'error');
      updateAccountUI();
      return;
    }

    const pullRes = await pullCloudSave({ protectHigherLocal: true });
    if (pullRes.keptHigherLocal) {
      setAuthFeedback(
        `Logget inn! Beholdte din høyeste fremgang (Nivå ${pullRes.localLvl} > ${pullRes.remoteLvl}) og lagret den i skyen! ✅`,
        'ok'
      );
      setStatus(`☁️ Beholdt Nivå ${pullRes.localLvl} og lagret i skyen!`);
    } else if (pullRes.restored) {
      await applyCloudStoreToGame();
      setAuthFeedback('Logget inn! Skylagringen din ble lastet inn! ✅', 'ok');
      setStatus('☁️ Logget inn og hentet fremgangen din fra skyen!');
    } else if (pullRes.uploadedGuest) {
      setAuthFeedback('Logget inn! Gjestefremgangen din ble lagret i skyen! 🎉', 'ok');
      setStatus('☁️ Logget inn! Gjestefremgangen din er nå lagret i skyen.');
    } else if (pullRes.reason === 'setup_needed') {
      setAuthFeedback('Logget inn! Kjør SQL-koden i supabase_schema.sql i Supabase SQL Editor for å skru på skylagring.', 'info');
    } else {
      setAuthFeedback(pullRes.error || 'Logget inn!', pullRes.ok ? 'ok' : 'error');
    }
    updateAccountUI();
  });
}

if (authPullBtn) {
  authPullBtn.addEventListener('click', async () => {
    const res = await pullCloudSave();
    if (res.restored) {
      await applyCloudStoreToGame();
      setAuthFeedback('Hentet nyeste lagring fra skyen! ✅', 'ok');
    } else if (res.reason === 'setup_needed') {
      setAuthFeedback('Kjør supabase_schema.sql i Supabase SQL Editor først.', 'info');
    } else {
      setAuthFeedback(res.error || 'Ingen ny lagring å hente.', res.ok ? 'ok' : 'error');
    }
    updateAccountUI();
  });
}

if (authPushBtn) {
  authPushBtn.addEventListener('click', async () => {
    const res = await pushCloudSaveNow();
    if (res.ok) {
      setAuthFeedback('Lagret i skyen! ✅', 'ok');
    } else if (res.reason === 'setup_needed') {
      setAuthFeedback('Kjør supabase_schema.sql i Supabase SQL Editor først.', 'info');
    } else {
      setAuthFeedback(res.error || 'Kunne ikke lagre.', 'error');
    }
    updateAccountUI();
  });
}

if (authLogoutBtn) {
  authLogoutBtn.addEventListener('click', async () => {
    await signOutUser();
    setAuthFeedback('Logget ut! Fremgangen er fortsatt lagret lokalt.', 'ok');
    setStatus('Logget ut av skykontoen.');
    updateAccountUI();
  });
}

if (closeAdminBtn) {
  closeAdminBtn.addEventListener('click', () => {
    closeAdminBtn.blur();
    closeAdminPanel();
  });
}

if (adminModalEl) {
  adminModalEl.addEventListener('click', (event) => {
    if (event.target === adminModalEl) closeAdminPanel();
  });
}

if (adminSearchEl) {
  adminSearchEl.addEventListener('input', renderAdminPanel);
}

if (adminExportBtn) {
  adminExportBtn.addEventListener('click', () => {
    if (!isAdminUser()) return;
    const blob = new Blob([JSON.stringify(getAdminLog(), null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'lootbuds-admin-log.json';
    a.click();
    URL.revokeObjectURL(url);
  });
}

if (adminClearBtn) {
  adminClearBtn.addEventListener('click', () => {
    if (!isAdminUser()) return;
    clearAdminLog();
    renderAdminPanel();
  });
}

if (closeArcadeBtn) {
  closeArcadeBtn.addEventListener('click', () => {
    closeArcadeBtn.blur();
    closeArcade();
  });
}

if (arcadeModalEl) {
  arcadeModalEl.addEventListener('click', (event) => {
    if (event.target === arcadeModalEl) closeArcade();
  });
}

arcadeTabMemoryBtn.addEventListener('click', () => switchArcadeTab('memory'));
arcadeTabReactionBtn.addEventListener('click', () => switchArcadeTab('reaction'));
arcadeTabStarsBtn.addEventListener('click', () => switchArcadeTab('stars'));
if (arcadeTabCannonBtn) arcadeTabCannonBtn.addEventListener('click', () => switchArcadeTab('cannon'));
if (cannonPlayBotBtn) cannonPlayBotBtn.addEventListener('click', () => openCannonBetModal({ mode: 'bot' }));
if (exitCannonBtn) exitCannonBtn.addEventListener('click', () => closeCannonDuel(true));
if (cannonLeftBtn) {
  const stopMove = () => cannonGame.setMoveDir(0);
  cannonLeftBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); cannonGame.setMoveDir(-1); });
  cannonLeftBtn.addEventListener('pointerup', stopMove);
  cannonLeftBtn.addEventListener('pointerleave', stopMove);
  cannonLeftBtn.addEventListener('pointercancel', stopMove);
}
if (cannonRightBtn) {
  const stopMove = () => cannonGame.setMoveDir(0);
  cannonRightBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); cannonGame.setMoveDir(1); });
  cannonRightBtn.addEventListener('pointerup', stopMove);
  cannonRightBtn.addEventListener('pointerleave', stopMove);
  cannonRightBtn.addEventListener('pointercancel', stopMove);
}
if (cannonFireBtn) cannonFireBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); cannonGame.fire(); });

// Jevn touch/muse-draing rett på 3D-kanonbanen (deilig på mobil!)
if (cannonStageEl) {
  let cannonDragging = false;
  const updateDragPos = (clientX) => {
    const rect = cannonStageEl.getBoundingClientRect();
    if (!rect.width) return;
    const norm = ((clientX - rect.left) / rect.width) * 2 - 1;
    cannonGame.setTargetNorm(Math.max(-1, Math.min(1, norm * 1.35)));
  };
  cannonStageEl.addEventListener('pointerdown', (e) => {
    if (activeRealm !== 'cannon') return;
    cannonDragging = true;
    updateDragPos(e.clientX);
  });
  cannonStageEl.addEventListener('pointermove', (e) => {
    if (!cannonDragging || activeRealm !== 'cannon') return;
    updateDragPos(e.clientX);
  });
  const endDrag = () => { cannonDragging = false; };
  cannonStageEl.addEventListener('pointerup', endDrag);
  cannonStageEl.addEventListener('pointercancel', endDrag);
}

if (cannonModeBotBtn) {
  cannonModeBotBtn.addEventListener('click', () => {
    if (!cannonBetContext) return;
    cannonBetContext.mode = 'bot';
    cannonBetContext.oppId = null;
    cannonBetContext.oppName = 'Robot-kaptein';
    const botMax = getBotMaxBet(state.player.level ?? 1);
    if (cannonBetInputEl && sanitizeCannonBet(cannonBetInputEl.value) > botMax) {
      cannonBetInputEl.value = String(botMax);
    }
    updateCannonBetModalUI();
  });
}
if (cannonModePlayersBtn) {
  cannonModePlayersBtn.addEventListener('click', () => {
    if (!cannonBetContext) return;
    cannonBetContext.mode = 'multiplayer';
    const players = Array.isArray(remotePlayersList) ? remotePlayersList : [];
    if (players.length > 0 && !cannonBetContext.oppId) {
      cannonBetContext.oppId = players[0].playerId;
      cannonBetContext.oppName = sanitizeDisplayName(players[0].displayName, 'Spiller');
    } else if (players.length === 0) {
      cannonBetContext.oppId = null;
      cannonBetContext.oppName = '';
    }
    renderCannonOpponentPicker();
    updateCannonBetModalUI();
  });
}

cannonBetPresetBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    if (!cannonBetInputEl || btn.disabled) return;
    cannonBetInputEl.value = btn.dataset.bet || '0';
    updateCannonBetModalUI();
  });
});
if (cannonBetInputEl) {
  cannonBetInputEl.addEventListener('input', updateCannonBetModalUI);
}
if (cannonBetCancelBtn) {
  cannonBetCancelBtn.addEventListener('click', closeCannonBetModal);
}
if (cannonBetModalEl) {
  cannonBetModalEl.addEventListener('click', (e) => {
    if (e.target === cannonBetModalEl) closeCannonBetModal();
  });
}
if (cannonBetConfirmBtn) {
  cannonBetConfirmBtn.addEventListener('click', async () => {
    const ctx = cannonBetContext;
    if (!ctx) return;
    const bet = sanitizeCannonBet(cannonBetInputEl ? cannonBetInputEl.value : 0);
    const balance = state.player.coins ?? 0;
    const botMax = getBotMaxBet(state.player.level ?? 1);
    if (bet > balance || (ctx.mode === 'bot' && bet > botMax) || (ctx.mode !== 'bot' && !ctx.oppId)) {
      updateCannonBetModalUI();
      return;
    }
    closeCannonBetModal();
    if (ctx.mode === 'bot') {
      if (bet > 0) {
        state.player.coins = (state.player.coins ?? 0) - bet;
        render();
        await savePlayer(state.player);
      }
      startCannonDuel({ mode: 'bot', bet });
    } else {
      sendCannonChallenge(ctx.oppId, ctx.oppName, bet, Boolean(ctx.isCounterOffer));
    }
  });
}

if (cannonInviteDeclineBtn) {
  cannonInviteDeclineBtn.addEventListener('click', () => {
    const inv = pendingCannonInvite;
    cannonInviteOpen = false;
    pendingCannonInvite = null;
    cannonInviteModalEl.hidden = true;
    if (inv) {
      broadcastCannonEvent({
        kind: 'decline',
        targetPlayerId: inv.fromPlayerId,
        duelId: inv.duelId,
        fromName: sanitizeDisplayName(state.player.displayName, 'Spiller'),
      });
    }
  });
}
if (cannonInviteCounterBtn) {
  cannonInviteCounterBtn.addEventListener('click', () => {
    const inv = pendingCannonInvite;
    cannonInviteOpen = false;
    pendingCannonInvite = null;
    cannonInviteModalEl.hidden = true;
    if (!inv) return;
    openCannonBetModal({
      mode: 'multiplayer',
      oppId: inv.fromPlayerId,
      oppName: sanitizeDisplayName(inv.fromName, 'Spiller'),
      defaultBet: inv.bet || 10,
      isCounterOffer: true,
    });
  });
}
if (cannonInviteAcceptBtn) {
  cannonInviteAcceptBtn.addEventListener('click', async () => {
    const inv = pendingCannonInvite;
    if (!inv) return;
    const bet = sanitizeCannonBet(inv.bet);
    if ((state.player.coins ?? 0) < bet) {
      if (cannonInviteErrorEl) {
        cannonInviteErrorEl.hidden = false;
        cannonInviteErrorEl.textContent = `Du har ikke nok mynter (${state.player.coins ?? 0} 🪙).`;
      }
      return;
    }
    cannonInviteOpen = false;
    pendingCannonInvite = null;
    cannonInviteModalEl.hidden = true;
    if (bet > 0) {
      state.player.coins = (state.player.coins ?? 0) - bet;
      render();
      await savePlayer(state.player);
    }
    broadcastCannonEvent({
      kind: 'accept',
      targetPlayerId: inv.fromPlayerId,
      duelId: inv.duelId,
      bet,
      fromName: sanitizeDisplayName(state.player.displayName, 'Spiller'),
    });
    startCannonDuel({
      mode: 'multiplayer',
      oppId: inv.fromPlayerId,
      oppName: sanitizeDisplayName(inv.fromName, 'Spiller'),
      bet,
      duelId: inv.duelId,
    });
  });
}
memoryRestartBtn.addEventListener('click', initMemoryGame);
reactionPadEl.addEventListener('click', handleReactionClick);
starsStartBtn.addEventListener('click', startStarsGame);

if (slideSummaryCloseBtn) {
  slideSummaryCloseBtn.addEventListener('click', () => {
    slideSummaryCloseBtn.blur();
    closeSlideSummaryModal();
  });
}

if (slideSummaryModalEl) {
  slideSummaryModalEl.addEventListener('click', (event) => {
    if (event.target === slideSummaryModalEl) {
      closeSlideSummaryModal();
    }
  });
}

if (questNoticeBtn) {
  questNoticeBtn.addEventListener('click', () => {
    questNoticeBtn.blur();
    closeQuestNotice();
  });
}

if (questNoticeModalEl) {
  questNoticeModalEl.addEventListener('click', (event) => {
    if (event.target === questNoticeModalEl) {
      closeQuestNotice();
    }
  });
}

if (onlinePillBtn) {
  onlinePillBtn.addEventListener('click', () => {
    onlinePillBtn.blur();
    if (playersModalOpen) closePlayersModal();
    else openPlayersModal();
  });
}

if (friendsPillBtn) {
  friendsPillBtn.addEventListener('click', () => {
    friendsPillBtn.blur();
    if (friendsModalOpen) closeFriendsModal();
    else openFriendsModal();
  });
}

if (closeFriendsBtn) {
  closeFriendsBtn.addEventListener('click', () => {
    closeFriendsBtn.blur();
    closeFriendsModal();
  });
}

if (friendsModalEl) {
  friendsModalEl.addEventListener('click', (event) => {
    if (event.target === friendsModalEl) closeFriendsModal();
  });
}

if (friendsOpenPlayersBtn) {
  friendsOpenPlayersBtn.addEventListener('click', () => {
    closeFriendsModal();
    openPlayersModal();
  });
}

if (friendsChatModeBtn) {
  friendsChatModeBtn.addEventListener('click', () => {
    setChatScope(getChatScope() === 'friends' ? 'public' : 'friends');
  });
}

if (chatScopeBtn) {
  chatScopeBtn.addEventListener('click', () => {
    const cur = getChatScope();
    const next = cur === 'public' ? 'friends' : cur === 'friends' ? 'plot' : 'public';
    setChatScope(next);
  });
}

if (chatScopeSelectEl) {
  chatScopeSelectEl.addEventListener('change', () => {
    setChatScope(chatScopeSelectEl.value);
  });
}

if (inviteAllBtn) {
  inviteAllBtn.addEventListener('click', () => {
    inviteAllBtn.blur();
    sendPlotInviteTo(null, 'alle');
  });
}

if (decorInviteBtn) {
  decorInviteBtn.addEventListener('click', () => {
    decorInviteBtn.blur();
    sendPlotInviteTo(null, 'alle');
    closeDecorModal();
  });
}

if (visitHomeBtn) {
  visitHomeBtn.addEventListener('click', () => {
    visitHomeBtn.blur();
    stopVisitingPlot();
  });
}

if (inviteAcceptBtn) {
  inviteAcceptBtn.addEventListener('click', () => {
    const inv = pendingInvite;
    closePlotInviteModal();
    startVisitingPlot(inv);
  });
}

if (friendReqDeclineBtn) {
  friendReqDeclineBtn.addEventListener('click', () => {
    const req = pendingFriendRequest;
    friendReqOpen = false;
    pendingFriendRequest = null;
    if (friendReqModalEl) friendReqModalEl.hidden = true;
    if (req) {
      broadcastFriendEvent({
        kind: 'decline',
        targetPlayerId: req.fromPlayerId,
        fromName: sanitizeDisplayName(state.player.displayName, 'Spiller'),
      });
    }
  });
}
if (friendReqAcceptBtn) {
  friendReqAcceptBtn.addEventListener('click', async () => {
    const req = pendingFriendRequest;
    friendReqOpen = false;
    pendingFriendRequest = null;
    if (friendReqModalEl) friendReqModalEl.hidden = true;
    if (!req || !getAuthUser()) return;
    const senderName = sanitizeDisplayName(req.fromName, 'Spiller');
    await addFriendConfirmed(req.fromPlayerId, senderName, true);
    broadcastFriendEvent({
      kind: 'accept',
      targetPlayerId: req.fromPlayerId,
      fromName: sanitizeDisplayName(state.player.displayName, 'Spiller'),
      fromRegistered: true,
    });
  });
}

if (inviteDeclineBtn) {
  inviteDeclineBtn.addEventListener('click', () => {
    closePlotInviteModal();
  });
}

if (inviteModalEl) {
  inviteModalEl.addEventListener('click', (event) => {
    if (event.target === inviteModalEl) closePlotInviteModal();
  });
}

if (closePlayersBtn) {
  closePlayersBtn.addEventListener('click', () => {
    closePlayersBtn.blur();
    closePlayersModal();
  });
}

if (playersModalEl) {
  playersModalEl.addEventListener('click', (event) => {
    if (event.target === playersModalEl) {
      closePlayersModal();
    }
  });
}

closeCasinoBtn.addEventListener('click', () => {
  closeCasinoBtn.blur();
  closeCasino();
});

casinoModalEl.addEventListener('click', (event) => {
  if (event.target === casinoModalEl) {
    closeCasino();
  }
});

casinoTabSlotsBtn.addEventListener('click', () => {
  if (casinoSpinning) return;
  casinoTab = 'slots';
  casinoResultEl.className = 'casino-result';
  casinoResultEl.textContent = 'Velg innsats og trykk Enter for å spinne!';
  renderCasinoUI();
});

casinoTabCoinBtn.addEventListener('click', () => {
  if (casinoSpinning) return;
  casinoTab = 'coin';
  casinoResultEl.className = 'casino-result';
  casinoResultEl.textContent = 'Velg Krone eller Mynt og trykk Enter!';
  renderCasinoUI();
});

casinoPickHeadsBtn.addEventListener('click', () => {
  if (casinoSpinning) return;
  casinoGuess = 'heads';
  renderCasinoUI();
});

casinoPickTailsBtn.addEventListener('click', () => {
  if (casinoSpinning) return;
  casinoGuess = 'tails';
  renderCasinoUI();
});

casinoPlayBtn.addEventListener('click', () => {
  casinoPlayBtn.blur();
  playCasinoRound();
});

closeGearShopBtn.addEventListener('click', () => {
  closeGearShopBtn.blur();
  closeGearShop();
});

if (mallBackBtn) {
  mallBackBtn.addEventListener('click', () => {
    mallBackBtn.blur();
    mallView = 'hall';
    audio.playSfx('click');
    renderGearShop();
    focusFirstInModal(gearShopModalEl);
  });
}

gearShopModalEl.addEventListener('click', (event) => {
  if (event.target === gearShopModalEl) {
    closeGearShop();
  }
});

marketModalEl.addEventListener('click', (event) => {
  if (event.target === marketModalEl) {
    closeMarket();
  }
});

questsBtn.addEventListener('click', () => {
  questsBtn.blur();
  if (questsOpen) closeQuestsModal();
  else openQuestsModal();
});

closeQuestsBtn.addEventListener('click', () => {
  closeQuestsBtn.blur();
  closeQuestsModal();
});

questsModalEl.addEventListener('click', (event) => {
  if (event.target === questsModalEl) {
    closeQuestsModal();
  }
});

menuBtn.addEventListener('click', () => {
  menuBtn.blur();
  if (menuOpen) closeMenuModal();
  else openMenuModal();
});

closeMenuBtn.addEventListener('click', () => {
  closeMenuBtn.blur();
  closeMenuModal();
});

resumeGameBtn.addEventListener('click', () => {
  resumeGameBtn.blur();
  closeMenuModal();
});

menuCharacterBtn.addEventListener('click', () => {
  menuCharacterBtn.blur();
  openCharacterModal();
});

menuModalEl.addEventListener('click', (event) => {
  if (event.target === menuModalEl) {
    closeMenuModal();
  }
});

if (seasonSelectEl) {
  seasonSelectEl.addEventListener('change', async () => {
    state.player.seasonOverride = seasonSelectEl.value || 'auto';
    holidayBannerDismissed = false;
    lastCelebratedHolidayKey = null;
    applySeasonAndHoliday(state.player.seasonOverride, true);
    await savePlayer(state.player);
  });
}

if (holidayBannerCloseBtn) {
  holidayBannerCloseBtn.addEventListener('click', () => {
    clearHolidayBannerTimers();
    holidayBannerDismissed = true;
    if (holidayBannerEl) {
      holidayBannerEl.hidden = true;
      holidayBannerEl.classList.remove('is-fading');
    }
  });
}

languageSelectEl.addEventListener('change', async () => {
  const pref = languageSelectEl.value;
  setLanguagePreference(pref);
  state.player.language = pref;
  applyStaticTranslations();
  render();
  updateMultiplayerStatusUI();
  setStatus(t('startHint'));
  await savePlayer(state.player);
});

if (serverSelectEl) {
  serverSelectEl.addEventListener('change', async () => {
    state.player.serverRoom = serverSelectEl.value;
    await savePlayer(state.player);
    await startMultiplayerConnection();
    setStatus(`Koblet til server ${serverSelectEl.options[serverSelectEl.selectedIndex].text}!`);
  });
}

if (playerNameInputEl) {
  playerNameInputEl.addEventListener('change', async () => {
    const clean = sanitizeDisplayName(playerNameInputEl.value, 'Gjest');
    state.player.displayName = clean;
    playerNameInputEl.value = clean;
    if (typeof world.setLocalDisplayName === 'function') {
      world.setLocalDisplayName(clean);
    }
    await savePlayer(state.player);
  });
}

if (playerAgeSelectEl) {
  playerAgeSelectEl.addEventListener('change', async () => {
    state.player.ageGroup = playerAgeSelectEl.value || 'ukjent';
    await savePlayer(state.player);
    if (adminOpen) renderAdminPanel();
  });
}

if (playerCountrySelectEl) {
  playerCountrySelectEl.addEventListener('change', async () => {
    state.player.countryPref = playerCountrySelectEl.value || 'auto';
    await savePlayer(state.player);
    if (adminOpen) renderAdminPanel();
  });
}

musicToggleEl.addEventListener('change', () => {
  saveAudioSettings({ musicEnabled: musicToggleEl.checked });
});

sfxToggleEl.addEventListener('change', () => {
  saveAudioSettings({ sfxEnabled: sfxToggleEl.checked });
});

volumeSliderEl.addEventListener('input', () => {
  saveAudioSettings({ volume: Number(volumeSliderEl.value) / 100 });
});

decorBtn.addEventListener('click', () => {
  decorBtn.blur();
  if (decorOpen) closeDecorModal();
  else openDecorModal();
});

closeDecorBtn.addEventListener('click', () => {
  closeDecorBtn.blur();
  closeDecorModal();
});

characterBtn.addEventListener('click', () => {
  characterBtn.blur();
  if (characterOpen) closeCharacterModal();
  else openCharacterModal();
});

closeCharacterBtn.addEventListener('click', () => {
  closeCharacterBtn.blur();
  closeCharacterModal();
});

upgradeBtn.addEventListener('click', () => {
  upgradeBtn.blur();
  upgradeCabin();
});

cancelSlideBtn.addEventListener('click', () => {
  cancelSlideBtn.blur();
  closeSlideConfirm();
});

confirmSlideBtn.addEventListener('click', () => {
  confirmSlideBtn.blur();
  confirmAndStartSlide();
});

confirmSlideModalEl.addEventListener('click', (event) => {
  if (event.target === confirmSlideModalEl) {
    closeSlideConfirm();
  }
});

startLootBtn.addEventListener('click', () => {
  startLootBtn.blur();
  openActivityConfirm('loot');
});

if (lootChatBtn) {
  lootChatBtn.addEventListener('click', () => {
    lootChatBtn.blur();
    audio.unlock();
    openChat();
  });
}

exitLootBtn.addEventListener('click', () => {
  exitLootBtn.blur();
  if (activeRealm === 'loot') {
    openExitLootConfirm();
  }
});

if (cancelExitLootBtn) {
  cancelExitLootBtn.addEventListener('click', () => {
    cancelExitLootBtn.blur();
    closeExitLootConfirm();
  });
}

if (confirmExitLootBtn) {
  confirmExitLootBtn.addEventListener('click', () => {
    confirmExitLootBtn.blur();
    closeExitLootConfirm();
    endLootExpedition();
  });
}

if (confirmExitLootModalEl) {
  confirmExitLootModalEl.addEventListener('click', (event) => {
    if (event.target === confirmExitLootModalEl) {
      closeExitLootConfirm();
    }
  });
}

lootStageEl.addEventListener('pointerdown', (event) => {
  if (activeRealm !== 'loot') return;
  const got = lootWorld.handlePointerClick(event.clientX, event.clientY);
  if (got) handleLootPickup(got);
});

startGameBtn.addEventListener('click', () => {
  startGameBtn.blur();
  openActivityConfirm('slide');
});

fishModalCloseBtn.addEventListener('click', () => {
  fishModalCloseBtn.blur();
  closeFishModal();
});

fishModalEl.addEventListener('click', (event) => {
  if (event.target === fishModalEl) {
    closeFishModal();
  }
});

lootSummaryCloseBtn.addEventListener('click', () => {
  lootSummaryCloseBtn.blur();
  closeLootSummaryModal();
});

lootSummaryModalEl.addEventListener('click', (event) => {
  if (event.target === lootSummaryModalEl) {
    closeLootSummaryModal();
  }
});

petPrimaryBtn.addEventListener('click', () => {
  petPrimaryBtn.blur();
  if (petModalMode === 'unlock' && petModalPet) {
    buyPet(petModalPet);
  } else {
    closePetModal(false);
  }
});

petSecondaryBtn.addEventListener('click', () => {
  petSecondaryBtn.blur();
  closePetModal(true);
});

petModalEl.addEventListener('click', (event) => {
  if (event.target === petModalEl) {
    closePetModal(petModalMode === 'unlock');
  }
});

if (ferryCancelBtn) {
  ferryCancelBtn.addEventListener('click', () => {
    ferryCancelBtn.blur();
    closeFerryModal();
  });
}

if (ferryConfirmBtn) {
  ferryConfirmBtn.addEventListener('click', () => {
    ferryConfirmBtn.blur();
    handleFerryConfirm();
  });
}

if (ferryModalEl) {
  ferryModalEl.addEventListener('click', (event) => {
    if (event.target === ferryModalEl) {
      closeFerryModal();
    }
  });
}

// Flytende 360° touch-joystick (dra hvor som helst på skjermen for å gå!) + «Handl»-knapp
const minimapCardEl = minimapCanvas.closest('.minimap-card');
if (minimapCardEl) {
  minimapCardEl.addEventListener('click', () => {
    minimapCardEl.classList.toggle('is-expanded');
  });
}

const mobileControlsEl = document.getElementById('mobile-controls');
const mobileChatBtn = document.getElementById('mobile-chat-btn');
const mobileActionBtn = document.getElementById('mobile-action-btn');
const touchJoystickEl = document.getElementById('touch-joystick');
const touchJoystickKnobEl = document.getElementById('touch-joystick-knob');

let activeTouchId = null;
let touchOriginX = 0;
let touchOriginY = 0;
let touchMode = null; // 'world' | 'loot'
const TOUCH_MAX_RADIUS = 38;
const TOUCH_DEADZONE = 8;

function stopTouchJoystick() {
  activeTouchId = null;
  if (touchJoystickEl) touchJoystickEl.hidden = true;
  if (touchJoystickKnobEl) {
    touchJoystickKnobEl.style.transform = 'translate(0px, 0px)';
  }
  if (touchMode === 'loot') {
    lootWorld.setMovement(0, 0);
  } else if (touchMode === 'mall') {
    mallWorld.setMovement(0, 0);
  } else if (touchMode === 'escape') {
    escapeWorld.setMovement(0, 0);
  } else if (touchMode === 'jungle') {
    jungleGame.setMovement(0, 0);
  } else if (touchMode === 'bomber') {
    bomberGame.setMovement(0, 0);
  } else if (touchMode === 'world') {
    world.setMovement(0, 0);
  }
  touchMode = null;
}

function attachTouchDrag(el, mode) {
  if (!el) return;
  el.addEventListener(
    'touchstart',
    (event) => {
      if (mode === 'world' && (getActiveModalEl() || confirmSlideOpen || chatOpen || activeRealm)) {
        return;
      }
      if (mode === 'loot' && activeRealm !== 'loot') return;
      if (mode === 'mall' && (activeRealm !== 'mall' || gearShopOpen || characterOpen)) return;
      if (mode === 'bomber' && (activeRealm !== 'bomber' || (event.target && event.target.closest && (event.target.closest('.bomber-mobile-dpad') || event.target.closest('#bomber-drop-btn'))))) return;
      if (activeTouchId !== null || event.touches.length === 0) return;

      const touch = event.touches[0];
      activeTouchId = touch.identifier;
      touchOriginX = touch.clientX;
      touchOriginY = touch.clientY;
      touchMode = mode;
      audio.unlock();

      if (touchJoystickEl) {
        touchJoystickEl.style.left = `${touchOriginX}px`;
        touchJoystickEl.style.top = `${touchOriginY}px`;
        touchJoystickEl.hidden = false;
      }
      if (touchJoystickKnobEl) {
        touchJoystickKnobEl.style.transform = 'translate(0px, 0px)';
      }
    },
    { passive: true }
  );

  el.addEventListener(
    'touchmove',
    (event) => {
      if (activeTouchId === null || touchMode !== mode) return;
      let touch = null;
      for (const tItem of event.touches) {
        if (tItem.identifier === activeTouchId) {
          touch = tItem;
          break;
        }
      }
      if (!touch) return;
      event.preventDefault();

      const dxRaw = touch.clientX - touchOriginX;
      const dyRaw = touch.clientY - touchOriginY;
      const dist = Math.hypot(dxRaw, dyRaw);
      const clamped = Math.min(TOUCH_MAX_RADIUS, dist);
      const angle = Math.atan2(dyRaw, dxRaw);
      const knobX = dist > 0.01 ? Math.cos(angle) * clamped : 0;
      const knobY = dist > 0.01 ? Math.sin(angle) * clamped : 0;

      if (touchJoystickKnobEl) {
        touchJoystickKnobEl.style.transform = `translate(${knobX}px, ${knobY}px)`;
      }

      if (dist < TOUCH_DEADZONE) {
        if (mode === 'loot') lootWorld.setMovement(0, 0);
        else if (mode === 'mall') mallWorld.setMovement(0, 0);
        else if (mode === 'escape') escapeWorld.setMovement(0, 0);
        else if (mode === 'jungle') jungleGame.setMovement(0, 0);
        else if (mode === 'bomber') bomberGame.setMovement(0, 0);
        else world.setMovement(0, 0);
        return;
      }

      const norm = Math.min(1, clamped / TOUCH_MAX_RADIUS);
      const moveX = Math.cos(angle) * norm;
      const moveZ = Math.sin(angle) * norm;
      if (mode === 'loot') {
        lootWorld.setMovement(moveX, moveZ);
      } else if (mode === 'mall') {
        mallWorld.setMovement(moveX, moveZ);
      } else if (mode === 'escape') {
        escapeWorld.setMovement(moveX, moveZ);
      } else if (mode === 'jungle') {
        jungleGame.setMovement(moveX, moveZ);
      } else if (mode === 'bomber') {
        // Lås mobil-joystick strengt til én retning (aldri diagonal/ufrivillig hjørnedans!)
        if (Math.abs(moveX) >= Math.abs(moveZ)) {
          bomberGame.setMovement(Math.sign(moveX), 0);
        } else {
          bomberGame.setMovement(0, Math.sign(moveZ));
        }
      } else {
        world.setMovement(moveX, moveZ);
      }
    },
    { passive: false }
  );

  const handleTouchEnd = (event) => {
    if (activeTouchId === null || touchMode !== mode) return;
    for (const tItem of event.changedTouches) {
      if (tItem.identifier === activeTouchId) {
        stopTouchJoystick();
        break;
      }
    }
  };
  el.addEventListener('touchend', handleTouchEnd, { passive: true });
  el.addEventListener('touchcancel', handleTouchEnd, { passive: true });
}

attachTouchDrag(worldContainer, 'world');
attachTouchDrag(lootStageEl, 'loot');
attachTouchDrag(mallStageEl, 'mall');
attachTouchDrag(document.getElementById('escape-stage'), 'escape');
attachTouchDrag(document.getElementById('jungle-stage'), 'jungle');
attachTouchDrag(document.getElementById('bomber-stage'), 'bomber');

if (exitMallBtn) {
  exitMallBtn.addEventListener('click', () => {
    exitMallBtn.blur();
    closeMall3D();
  });
}

if (mallStageEl) {
  mallStageEl.addEventListener('pointerdown', (event) => {
    if (activeRealm !== 'mall' || gearShopOpen || characterOpen) return;
    const hit = mallWorld.handlePointerClick(event.clientX, event.clientY);
    if (!hit) return;
    if (hit.exit) {
      closeMall3D();
    } else if (hit.store) {
      openGearShop(hit.store.id);
    }
  });
}

// Sveip (swipe) i 3D-vannsklien for mobil: venstre/høyre/opp/ned!
let slideSwipeStart = null;
slideStageEl.addEventListener(
  'touchstart',
  (event) => {
    if (activeRealm !== 'slide' || event.touches.length === 0) return;
    const t0 = event.touches[0];
    slideSwipeStart = { x: t0.clientX, y: t0.clientY, done: false };
  },
  { passive: true }
);
slideStageEl.addEventListener(
  'touchmove',
  (event) => {
    if (!slideSwipeStart || slideSwipeStart.done || activeRealm !== 'slide') return;
    const t0 = event.touches[0];
    const dx = t0.clientX - slideSwipeStart.x;
    const dy = t0.clientY - slideSwipeStart.y;
    if (Math.hypot(dx, dy) < 28) return;
    event.preventDefault();
    slideSwipeStart.done = true;
    if (Math.abs(dx) > Math.abs(dy)) {
      if (dx > 0) slideGame.moveRight();
      else slideGame.moveLeft();
    } else {
      if (dy < 0) slideGame.jump();
      else slideGame.duck();
    }
  },
  { passive: false }
);
slideStageEl.addEventListener(
  'touchend',
  () => {
    slideSwipeStart = null;
  },
  { passive: true }
);

if (mobileChatBtn) {
  mobileChatBtn.addEventListener('click', (event) => {
    event.preventDefault();
    mobileChatBtn.blur();
    audio.unlock();
    openChat();
  });
}

if (mobileActionBtn) {
  let lastActionAt = 0;
  const triggerMobileAction = (event) => {
    event.preventDefault();
    event.stopPropagation();
    const now = Date.now();
    if (now - lastActionAt < 220) return;
    lastActionAt = now;
    audio.unlock();

    if (activeRealm === 'loot') {
      const got = lootWorld.collectNearest();
      if (got) handleLootPickup(got);
      return;
    }
  
  if (activeRealm === 'mall') {
      if (nearMallStore) openGearShop(nearMallStore.id);
      else if (nearMallExit) closeMall3D();
      else openGearShop('hall');
      return;
    }
    if (activeRealm === 'escape-lobby' || activeRealm === 'escape') {
      triggerEscapeInteract();
      return;
    }
    if (activeRealm === 'jungle') {
      jungleGame.jump();
      return;
    }
    if (activeRealm === 'bomber') {
      if (bomberGame.isWaitingRespawn()) {
        if (bomberGame.getRespawnWaitSec() > 0) {
          showBomberToast(`⏳ Vent ${Math.ceil(bomberGame.getRespawnWaitSec())} sek før du kan starte på nytt!`, 1000);
        } else {
          bomberGame.respawnLocal();
          if (bomberDropBtn) bomberDropBtn.textContent = '💥 BOMBE';
          showBomberToast('↻ Startet på ny plass! Pass deg for bombene!', 1800);
        }
      } else {
        bomberGame.dropLocalBomb();
      }
      return;
    }
    if (activeRealm === 'slide') {
      slideGame.jump();
      return;
    }
    if (!tryInteractNearby()) {
      if (isOnProperty && !upgradeBtn.disabled) {
        upgradeCabin();
      } else {
        openActivityConfirm('loot');
      }
    }
  };

  mobileActionBtn.addEventListener('touchend', triggerMobileAction, { passive: false });
  mobileActionBtn.addEventListener('click', triggerMobileAction);
}

if (closeTownhallBtn) {
  closeTownhallBtn.addEventListener('click', () => {
    closeTownhallBtn.blur();
    closeTownHall();
  });
}
if (townhallModalEl) {
  townhallModalEl.addEventListener('click', (event) => {
    if (event.target === townhallModalEl) closeTownHall();
  });
}
if (townhallTabOpenBtn) townhallTabOpenBtn.addEventListener('click', () => { townhallTab = 'open'; renderTownHallProposals(); });
if (townhallTabApprovedBtn) townhallTabApprovedBtn.addEventListener('click', () => { townhallTab = 'approved'; renderTownHallProposals(); });
if (townhallTabRejectedBtn) townhallTabRejectedBtn.addEventListener('click', () => { townhallTab = 'rejected'; renderTownHallProposals(); });
if (townhallFormEl) {
  townhallFormEl.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!townhallFeedbackEl) return;
    townhallFeedbackEl.hidden = false;
    const res = await submitProposal({
      playerId: getProposalPlayerId(),
      authorName: sanitizeDisplayName(state.player.displayName, 'Spiller'),
      level: state.player.level ?? 1,
      title: townhallTitleInputEl?.value || '',
      description: townhallDescInputEl?.value || '',
    });
    if (!res.ok) {
      townhallFeedbackEl.textContent = res.error;
      townhallFeedbackEl.className = 'auth-feedback is-error';
      return;
    }
    proposalsCache = res.list;
    broadcastProposalEvent(res.proposal);
    if (townhallTitleInputEl) townhallTitleInputEl.value = '';
    if (townhallDescInputEl) townhallDescInputEl.value = '';
    townhallFeedbackEl.textContent = '🎉 Forslaget ditt er sendt inn til Rådhuset!';
    townhallFeedbackEl.className = 'auth-feedback is-ok';
    townhallTab = 'open';
    audio.playSfx('coin');
    renderTownHallProposals();
    if (adminOpen) renderAdminProposals();
  });
}

if (decorMoveDoneBtn) {
  decorMoveDoneBtn.addEventListener('click', () => stopDecorMoveMode());
}
if (decorResetPosBtn) {
  decorResetPosBtn.addEventListener('click', async () => {
    state.player.decorPositions = {};
    world.setPropertyDecor(getPropertyDecor(), {});
    audio.playSfx('click');
    setStatus('Alle gjenstander på tomten er tilbake på standardplassene sine!');
    await savePlayer(state.player);
  });
}
if (animalNameCancelBtn) {
  animalNameCancelBtn.addEventListener('click', () => {
    if (animalNameContext && animalNameContext.isRequired) return;
    closeAnimalNameModal();
  });
}
if (animalNameFormEl) {
  animalNameFormEl.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!animalNameContext) return;
    const raw = String(animalNameInputEl?.value || '').trim();
    const filtered = censorText(raw);
    const cleaned = String(filtered?.text ?? raw).replace(/\*/g, '').trim().slice(0, 16);
    if (cleaned.length < 2) {
      if (animalNameErrorEl) {
        animalNameErrorEl.hidden = false;
        animalNameErrorEl.textContent = 'Skriv et gyldig, barnevennlig navn (minst 2 tegn)!';
      }
      return;
    }
    const map = getAnimalNamesMap();
    map[animalNameContext.animalId] = cleaned;
    const savedIcon = animalNameContext.icon;
    const doneCb = animalNameContext.onDone;
    closeAnimalNameModal();
    syncGearAndPet();
    render();
    await savePlayer(state.player);
    setStatus(`${savedIcon} Navn lagret: «${cleaned}»!`);
    if (typeof doneCb === 'function') doneCb(cleaned);
  });
}

if (tipBubbleCloseBtn) {
  tipBubbleCloseBtn.addEventListener('click', () => hideTipBubble());
}
if (tipBubbleActionBtn) {
  tipBubbleActionBtn.addEventListener('click', () => {
    const action = tipBubbleActionBtn.dataset.action;
    hideTipBubble();
    if (action === 'signup') openAuthModal('signup');
    else if (action === 'townhall') openTownHall();
    else if (action === 'decor') openDecorModal();
  });
}

// --- Nyttige tips-bobler som dukker opp og forsvinner automatisk ---
let tipHideTimer = null;
let tipFadeTimer = null;
let tipIntervalTimer = null;
let tipIndex = 0;

const GAME_TIPS = [
  {
    id: 'account',
    icon: '☁️',
    title: 'Ta vare på fremgangen din!',
    text: 'Lag gratis konto via «Logg inn» for å lagre lvl, mynter, hus og dyr på både PC og mobil.',
    actionLabel: 'Lag konto',
    action: 'signup',
    guestOnly: true,
  },
  {
    id: 'townhall',
    icon: '🏛️',
    title: 'Rådhuset',
    text: 'På lvl 5 kan du legge inn 1 forslag i uken i Rådhuset – og alle spillere kan stemme!',
  },
  {
    id: 'cannon',
    icon: '💣',
    title: 'Kanon 3D-portalen',
    text: 'Stå i Kanon-portalen i Sentrum! Sats mynter i potten mot Robot-kaptein eller ekte spillere.',
  },
  {
    id: 'fishing',
    icon: '🎣',
    title: 'Fiskeplassen',
    text: 'Trykk Space så fort det napper i Byparken! 1 av 50 kast gir en sjelden jackpot-bonus.',
  },
  {
    id: 'pets',
    icon: '🐾',
    title: 'Kjæledyr looter selv!',
    text: 'Katt (lvl 10) og Hund (lvl 20) henter loot for deg i loot-banene. Hold dem mette over 25 %!',
  },
  {
    id: 'horse',
    icon: '🐴',
    title: 'Ridehest på lvl 30',
    text: 'På lvl 30 kan du bytte ut rulleskøyter & skateboard med en rask 3D-hest (+32 % fart) i Sport & Fritid!',
  },
  {
    id: 'plot',
    icon: '🏠',
    title: 'Din egen tomt',
    text: 'Åpne «Tomt» for å flytte blomsterbed og møbler fritt – og inviter venner til privat tomt-chat!',
  },
  {
    id: 'chat',
    icon: '💬',
    title: 'Chat-modi',
    text: 'Trykk Enter for å chatte! Bytt mellom 🌍 Alle, 👥 Venner og 🏠 Privat tomt-chat.',
  },
  {
    id: 'island',
    icon: '🏝️',
    title: 'Gulløya',
    text: 'Spar til Ferje-pass (350 mynter) på lvl 8 for å seile til solfylte Gulløya med store skatter!',
  },
  {
    id: 'slide',
    icon: '🌊',
    title: '3D Vannsklie',
    text: 'Ta Vannsklie-portalen i Sentrum og samle alt før mållinjen for ekstra bonus!',
  },
  {
    id: 'mall',
    icon: '🛍️',
    title: 'Kjøpesenteret',
    text: 'Gå inn i Kjøpesenteret i Sentrum for å rusle mellom alle 5 butikkene i 3D.',
  },
  {
    id: 'quests',
    icon: '📋',
    title: 'Oppdrag & NPC-er',
    text: 'Sjekk «Oppdrag» og snakk med Mia, Tor og Nora i byen for ekstra XP og mynter!',
  },
];

function hideTipBubble() {
  if (!tipBubbleEl) return;
  if (tipHideTimer) { clearTimeout(tipHideTimer); tipHideTimer = null; }
  if (tipFadeTimer) { clearTimeout(tipFadeTimer); tipFadeTimer = null; }
  tipBubbleEl.hidden = true;
  tipBubbleEl.classList.remove('is-fading', 'is-account');
}

function showTipBubble(tip, durationMs = 9500) {
  if (!tipBubbleEl || !tip) return;
  // Ikke forstyrr aktive minispill, åpne vinduer eller høytidshilsenen!
  if (activeRealm || getActiveModalEl() || (holidayBannerEl && !holidayBannerEl.hidden)) return;
  hideTipBubble();
  if (tipBubbleIconEl) tipBubbleIconEl.textContent = tip.icon || '💡';
  if (tipBubbleTitleEl) tipBubbleTitleEl.textContent = tip.title || 'Tips';
  if (tipBubbleTextEl) tipBubbleTextEl.textContent = tip.text || '';
  if (tipBubbleActionBtn) {
    if (tip.actionLabel && tip.action) {
      tipBubbleActionBtn.textContent = tip.actionLabel;
      tipBubbleActionBtn.dataset.action = tip.action;
      tipBubbleActionBtn.hidden = false;
    } else {
      tipBubbleActionBtn.hidden = true;
      delete tipBubbleActionBtn.dataset.action;
    }
  }
  tipBubbleEl.classList.toggle('is-account', tip.id === 'account');
  tipBubbleEl.hidden = false;

  tipFadeTimer = setTimeout(() => {
    tipBubbleEl.classList.add('is-fading');
  }, Math.max(2000, durationMs - 700));
  tipHideTimer = setTimeout(() => {
    hideTipBubble();
  }, durationMs);
}

function showNextTipBubble() {
  if (activeRealm || getActiveModalEl() || (holidayBannerEl && !holidayBannerEl.hidden)) return;
  const isGuest = !getAuthUser();
  const pool = isGuest ? GAME_TIPS : GAME_TIPS.filter((tip) => !tip.guestOnly);
  if (pool.length === 0) return;
  // For gjester: vis kontotipset av og til til de logger inn!
  let chosen;
  if (isGuest && tipIndex % 5 === 0) {
    chosen = GAME_TIPS[0];
  } else {
    chosen = pool[tipIndex % pool.length];
  }
  tipIndex += 1;
  showTipBubble(chosen, chosen.id === 'account' ? 9500 : 8000);
}

function startTipBubbleScheduler() {
  if (tipIntervalTimer) clearInterval(tipIntervalTimer);
  // Sjeldnere tips så de føles nyttige og rolige (første etter ~12 s, deretter hvert 2. minutt)
  const initialDelay = holidayBannerEl && !holidayBannerEl.hidden ? 20000 : 12000;
  setTimeout(() => {
    showNextTipBubble();
  }, initialDelay);
  tipIntervalTimer = setInterval(() => {
    showNextTipBubble();
  }, 120000);
}

// --- Infobobler når spilleren står på portaler eller ved bygg ---
let lastPlaceInfoKey = '';

function getPlaceInfoForSnapshot(snapshot) {
  if (!snapshot || activeRealm || ferryActive || getActiveModalEl()) return null;

  if (snapshot.nearPortal) {
    const p = snapshot.nearPortal;
    const descByDistrict = {
      solenga: 'Samle tre, stein og mynter i 55 sek · perfekt startløkke! (Space / Enter)',
      gruvedalen: 'Ekstra mye stein, kobber og sjeldne kister i 55 sek! (Space / Enter)',
      krystallskogen: 'Høyt utbytte og sjeldne funn i skogsløkka! (Space / Enter)',
      skatteoya: 'Gulløyas hemmelige portal · +50 % bonusmynter! (Space / Enter)',
    };
    return {
      key: `portal:${p.id}`,
      kind: 'portal',
      icon: p.icon || '🌀',
      title: p.name,
      tag: 'Portal',
      text: descByDistrict[p.districtId] || 'Trykk Space / Enter for å starte loot-ekspedisjon!',
      actionLabel: 'Start',
      onAction: () => {
        openActivityConfirm('loot', p);
      },
    };
  }

  if (snapshot.nearSlidePortal) {
    return {
      key: 'portal:slide',
      kind: 'portal',
      icon: '🌊',
      title: SLIDE_PORTAL.name,
      tag: 'Portal',
      text: 'Skli i 3D, styr unna hindre og samle alt for ekstrabonus! (Space / Enter)',
      actionLabel: 'Start',
      onAction: () => openActivityConfirm('slide'),
    };
  }

  if (snapshot.nearCannonPortal) {
    return {
      key: 'portal:cannon',
      kind: 'portal',
      icon: '💣',
      title: CANNON_PORTAL.name,
      tag: 'Portal',
      text: '3D-duell! Sats mynter i potten mot Robot-kaptein eller ekte spillere.',
      actionLabel: 'Spill',
      onAction: () => openCannonBetModal({ mode: 'bot' }),
    };
  }

  if (snapshot.nearGokartPortal) {
    return {
      key: 'portal:gokart',
      kind: 'portal',
      icon: '🏎️',
      title: GOKART_PORTAL.name,
      tag: 'Portal',
      text: '2 runder i 3D! Sats mynter i potten mot Robot-fører eller ekte spillere!',
      actionLabel: 'Kjør',
      onAction: () => openKartBetModal({ mode: 'bot' }),
    };
  }

  if (snapshot.nearEscapePortal) {
    return {
      key: 'portal:escape',
      kind: 'portal',
      icon: '🔐',
      title: ESCAPE_PORTAL.name,
      tag: 'Portal',
      text: 'Gå inn i 3D-lobbyen & 3D-rommene! Nye adaptive gåter alene eller co-op!',
      actionLabel: 'Gå inn',
      onAction: () => openEscapeLobby3D(),
    };
  }

  if (snapshot.nearJunglePortal) {
    return {
      key: 'portal:jungle',
      kind: 'portal',
      icon: '🌴',
      title: JUNGLE_PORTAL.name,
      tag: 'Portal',
      text: 'Hinderløype med palmer, kasser & skattekister! Hopp med Space – solo eller co-op!',
      actionLabel: 'Spill',
      onAction: () => openJungleSetupModal({ mode: 'solo' }),
    };
  }

  if (snapshot.nearBomberPortal) {
    return {
      key: 'portal:bomber',
      kind: 'portal',
      icon: '💥',
      title: BOMBER_PORTAL.name,
      tag: 'Portal',
      text: 'Klassisk 2D bombe-arena for opptil 8 spillere! +20 🪙 per kill!',
      actionLabel: 'Spill',
      onAction: () => openBomberSetupModal(),
    };
  }

  if (snapshot.nearMainlandFerry) {
    const unlocked = hasIslandPass();
    return {
      key: `ferry:mainland:${unlocked ? 1 : 0}`,
      kind: 'ferry',
      icon: '⛴️',
      title: 'Ferjekai · Gulløya',
      tag: 'Ferje',
      text: unlocked
        ? `Seil til solfylte Gulløya (${ISLAND_UNLOCK.ticketPriceCoins} mynter ut · alltid gratis hjem).`
        : `Krever lvl ${ISLAND_UNLOCK.requiredLevel} + ${ISLAND_UNLOCK.passPriceCoins} mynter for Ferje-pass.`,
      actionLabel: unlocked ? 'Ta ferje' : 'Se info',
      onAction: () => openFerryModal('mainland'),
    };
  }

  if (snapshot.nearIslandFerry) {
    return {
      key: 'ferry:island',
      kind: 'ferry',
      icon: '⛴️',
      title: 'Ferjekai · Fastlandet',
      tag: 'Ferje',
      text: 'Seil tilbake til Østbyen-kaien – hjemreisen er alltid gratis!',
      actionLabel: 'Ta ferje',
      onAction: () => openFerryModal('island'),
    };
  }

  if (snapshot.nearMarket) {
    return {
      key: 'building:market',
      kind: 'building',
      icon: '⇄',
      title: t('marketName'),
      tag: 'Bygg',
      text: 'Bytt tre, stein og kobber mot mynter og gode tilbud. (Space / Enter)',
      actionLabel: 'Åpne',
      onAction: () => openMarket(),
    };
  }

  if (snapshot.nearGearShop) {
    return {
      key: 'building:mall',
      kind: 'building',
      icon: '🛍️',
      title: t('gearShopTitle'),
      tag: 'Bygg',
      text: 'Gå inn i 3D-senteret: Jernvare, Klesbutikk, Dyrebutikk og Sport & Fritid!',
      actionLabel: 'Gå inn',
      onAction: () => openMall3D(),
    };
  }

  if (snapshot.nearTownHall) {
    return {
      key: 'building:townhall',
      kind: 'building',
      icon: '🏛️',
      title: TOWN_HALL_SPOT.name,
      tag: 'Bygg',
      text: 'Legg inn forslag (lvl 5, 1 per uke) og stem på ideer fra andre spillere!',
      actionLabel: 'Åpne',
      onAction: () => openTownHall(),
    };
  }

  if (snapshot.nearCasino) {
    return {
      key: 'building:casino',
      kind: 'building',
      icon: '🎰',
      title: 'Gullkasinoet',
      tag: 'Bygg',
      text: 'Sats spillmynter på myntkast eller automat – husk at huset vinner alltid!',
      actionLabel: 'Åpne',
      onAction: () => openCasino(),
    };
  }

  if (snapshot.nearArcade) {
    return {
      key: 'building:arcade',
      kind: 'building',
      icon: '🎮',
      title: 'Spillhallen',
      tag: 'Bygg',
      text: 'Enkle minispill med raske mynt- og XP-belønninger! (Space / Enter)',
      actionLabel: 'Åpne',
      onAction: () => openArcade(),
    };
  }

  if (snapshot.nearFishing) {
    return {
      key: 'building:fishing',
      kind: 'building',
      icon: '🎣',
      title: t('fishingSpot'),
      tag: 'Sted',
      text: 'Trykk Space / Enter for å kaste snøret! 1 av 50 kast gir jackpot-bonus.',
      actionLabel: 'Fisk',
      onAction: () => {
        audio.unlock();
        fishing.interact();
      },
    };
  }

  return null;
}

let activePlaceInfoAction = null;
if (placeInfoActionBtn) {
  placeInfoActionBtn.addEventListener('click', () => {
    placeInfoActionBtn.blur();
    if (typeof activePlaceInfoAction === 'function') {
      activePlaceInfoAction();
    }
  });
}

let placeInfoFadeTimer = null;
let placeInfoHideTimer = null;

function clearPlaceInfoTimers() {
  if (placeInfoFadeTimer) { clearTimeout(placeInfoFadeTimer); placeInfoFadeTimer = null; }
  if (placeInfoHideTimer) { clearTimeout(placeInfoHideTimer); placeInfoHideTimer = null; }
}

function updatePlaceInfoBubble(snapshot) {
  if (!placeInfoBubbleEl) return;
  const info = getPlaceInfoForSnapshot(snapshot);
  if (!info) {
    if (lastPlaceInfoKey !== '') {
      clearPlaceInfoTimers();
      lastPlaceInfoKey = '';
      activePlaceInfoAction = null;
      placeInfoBubbleEl.hidden = true;
      placeInfoBubbleEl.classList.remove('is-portal', 'is-building', 'is-fading');
    }
    return;
  }

  // Ikke vis begge boblene samtidig
  if (tipBubbleEl && !tipBubbleEl.hidden) {
    hideTipBubble();
  }

  if (lastPlaceInfoKey === info.key) return;
  clearPlaceInfoTimers();
  lastPlaceInfoKey = info.key;
  activePlaceInfoAction = info.onAction || null;
  if (placeInfoIconEl) placeInfoIconEl.textContent = info.icon;
  if (placeInfoTitleEl) placeInfoTitleEl.textContent = info.title;
  if (placeInfoTagEl) placeInfoTagEl.textContent = info.tag;
  if (placeInfoTextEl) placeInfoTextEl.textContent = info.text;
  if (placeInfoActionBtn) {
    placeInfoActionBtn.textContent = info.actionLabel || 'Åpne';
    placeInfoActionBtn.hidden = !info.onAction;
  }
  placeInfoBubbleEl.classList.remove('is-fading');
  placeInfoBubbleEl.classList.toggle('is-portal', info.kind === 'portal');
  placeInfoBubbleEl.classList.toggle('is-building', info.kind === 'building');
  placeInfoBubbleEl.hidden = false;

  // Fas ut infoboblen etter passelig tid (5 sek) så den ikke blir stående i veien!
  const PLACE_INFO_DURATION_MS = 5000;
  placeInfoFadeTimer = setTimeout(() => {
    placeInfoBubbleEl.classList.add('is-fading');
  }, PLACE_INFO_DURATION_MS - 650);
  placeInfoHideTimer = setTimeout(() => {
    placeInfoBubbleEl.hidden = true;
    placeInfoBubbleEl.classList.remove('is-fading');
  }, PLACE_INFO_DURATION_MS);
}

// --- Gokart 3D (egen portal, bot/multiplayer og samme betting-pott som Kanon 3D!) ---
const kartBetModalEl = document.getElementById('kart-bet-modal');
const kartModeBotBtn = document.getElementById('kart-mode-bot-btn');
const kartModePlayersBtn = document.getElementById('kart-mode-players-btn');
const kartOpponentPickerEl = document.getElementById('kart-opponent-picker');
const kartOpponentListEl = document.getElementById('kart-opponent-list');
const kartBotLimitNoteEl = document.getElementById('kart-bot-limit-note');
const kartBetPresetBtns = Array.from(document.querySelectorAll('.kart-bet-preset'));
const kartBetBalanceEl = document.getElementById('kart-bet-balance');
const kartBetInputEl = document.getElementById('kart-bet-input');
const kartBetEachEl = document.getElementById('kart-bet-each');
const kartBetPotEl = document.getElementById('kart-bet-pot');
const kartBetPotBoxEl = document.getElementById('kart-bet-pot-box');
const kartBetErrorEl = document.getElementById('kart-bet-error');
const kartBetCancelBtn = document.getElementById('kart-bet-cancel-btn');
const kartBetConfirmBtn = document.getElementById('kart-bet-confirm-btn');

const kartInviteModalEl = document.getElementById('kart-invite-modal');
const kartInviteTitleEl = document.getElementById('kart-invite-title');
const kartInviteTextEl = document.getElementById('kart-invite-text');
const kartInvitePotBoxEl = document.getElementById('kart-invite-pot-box');
const kartInviteEachEl = document.getElementById('kart-invite-each');
const kartInvitePotEl = document.getElementById('kart-invite-pot');
const kartInviteErrorEl = document.getElementById('kart-invite-error');
const kartInviteDeclineBtn = document.getElementById('kart-invite-decline-btn');
const kartInviteCounterBtn = document.getElementById('kart-invite-counter-btn');
const kartInviteAcceptBtn = document.getElementById('kart-invite-accept-btn');

const kartOverlayEl = document.getElementById('kart-overlay');
const kartStageEl = document.getElementById('kart-stage');
const kartCountdownEl = document.getElementById('kart-countdown');
const kartLapEl = document.getElementById('kart-lap');
const kartRankEl = document.getElementById('kart-rank');
const kartHudPotEl = document.getElementById('kart-hud-pot');
const kartCoinsEl = document.getElementById('kart-coins');
const kartSpeedEl = document.getElementById('kart-speed');
const exitKartBtn = document.getElementById('exit-kart-btn');
const kartLeftBtn = document.getElementById('kart-left-btn');
const kartRightBtn = document.getElementById('kart-right-btn');
const kartBoostBtn = document.getElementById('kart-boost-btn');

let kartBetOpen = false;
let kartInviteOpen = false;
let kartBetContext = null;
let pendingKartInvite = null;
let pendingOutgoingKart = null;
let kartMode = 'bot';
let kartOpponentId = null;
let kartOpponentName = 'Robot-fører';
let kartActiveBet = 0;
let kartActiveRaceId = null;

function sanitizeKartBet(val) {
  const n = Math.floor(Number(val));
  if (!Number.isFinite(n) || n < 0) return 0;
  return n;
}

const kartGame = createLazyGame(() => createGokartGame(kartStageEl, {
  onHudUpdate: (hud) => {
    if (kartLapEl) kartLapEl.textContent = `${hud.lap}/${hud.totalLaps}`;
    if (kartRankEl) kartRankEl.textContent = `${hud.rank}.`;
    if (kartCoinsEl) kartCoinsEl.textContent = String(hud.coinsCollected);
    if (kartSpeedEl) kartSpeedEl.textContent = String(hud.speedKmh);
    if (kartCountdownEl) {
      if (hud.countdownLabel) {
        kartCountdownEl.hidden = false;
        kartCountdownEl.textContent = hud.countdownLabel;
      } else {
        kartCountdownEl.hidden = true;
      }
    }
    if (kartBoostBtn) {
      kartBoostBtn.disabled = !hud.racing || !hud.boostReady;
      kartBoostBtn.textContent = hud.boostReady
        ? '⚡ Turbo (Space)'
        : `⚡ Lader (${hud.boostPct}%)`;
    }
  },
  onBoost: () => audio.playSfx('upgrade'),
  onBump: () => audio.playSfx('miss'),
  onCoin: (gain) => {
    state.player.coins = (state.player.coins ?? 0) + gain;
    audio.playSfx('coin');
    render();
  },
  onProgressSync: (prog) => {
    if (kartMode === 'multiplayer' && kartOpponentId) {
      broadcastKartEvent({
        kind: 'pos',
        targetPlayerId: kartOpponentId,
        raceId: kartActiveRaceId,
        totalU: prog.totalU,
        offset: prog.offset,
      });
    }
  },
  onFinish: async ({ won, coinsCollected, timeSec }) => {
    const oppName = kartOpponentName;
    const bet = kartActiveBet;
    const pot = bet * 2;
    const isMulti = kartMode === 'multiplayer' && kartOpponentId;
    if (isMulti && won) {
      broadcastKartEvent({
        kind: 'finish',
        targetPlayerId: kartOpponentId,
        raceId: kartActiveRaceId,
        timeSec,
      });
    }
    closeKartRace(false);
    if (won) {
      const reward = pot > 0 ? pot : 35;
      state.player.coins = (state.player.coins ?? 0) + reward;
      grantXp(45, true);
      render();
      await savePlayer(state.player);
      launchConfetti();
      audio.playSfx('upgrade');
      openQuestNotice({
        icon: '🏆',
        title: pot > 0 ? `Vant potten på ${pot} 🪙!` : '1. plass i Gokart 3D! 🎉',
        text: `Du slo ${oppName} på ${timeSec} sek! (+${coinsCollected} 🪙 plukket underveis)`,
        reward: pot > 0 ? `Pott: +${pot} mynter & +45 XP!` : '+35 mynter & +45 XP!',
        isComplete: true,
      });
    } else {
      const consolation = pot > 0 ? 0 : 10;
      if (consolation > 0) state.player.coins = (state.player.coins ?? 0) + consolation;
      grantXp(20, true);
      render();
      await savePlayer(state.player);
      audio.playSfx('miss');
      openQuestNotice({
        icon: '🏁',
        title: '2. plass i mål!',
        text: pot > 0
          ? `${oppName} var hakket raskere og vant potten på ${pot} mynter.`
          : `${oppName} krysset mållinjen først. Prøv igjen med bedre turbo-timing!`,
        reward: pot > 0 ? '+20 XP' : '+10 mynter & +20 XP',
        isComplete: false,
      });
    }
  },
}), ['start']);

function renderKartOpponentPicker() {
  if (!kartOpponentListEl) return;
  kartOpponentListEl.innerHTML = '';
  const players = Array.isArray(remotePlayersList) ? remotePlayersList : [];
  if (players.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'cannon-picker-empty';
    empty.textContent = 'Ingen andre spillere online akkurat nå – prøv Robot-fører!';
    kartOpponentListEl.appendChild(empty);
    return;
  }
  for (const p of players) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'choice-btn';
    const cleanName = sanitizeDisplayName(p.displayName, 'Spiller');
    const selected = kartBetContext && kartBetContext.oppId === p.playerId;
    btn.classList.toggle('is-active', selected);
    btn.textContent = `🟢 ${cleanName}`;
    btn.addEventListener('click', () => {
      if (!kartBetContext) return;
      kartBetContext.oppId = p.playerId;
      kartBetContext.oppName = cleanName;
      renderKartOpponentPicker();
      updateKartBetModalUI();
    });
    kartOpponentListEl.appendChild(btn);
  }
}

function updateKartBetModalUI() {
  if (!kartBetContext) return;
  const isBot = kartBetContext.mode === 'bot';
  const isCounter = Boolean(kartBetContext.isCounterOffer);
  const balance = Math.max(0, Math.floor(Number(state.player.coins ?? 0)));
  const botMax = getBotMaxBet(state.player.level ?? 1);
  const nextTier = getNextBotBetTier(state.player.level ?? 1);
  const bet = sanitizeKartBet(kartBetInputEl ? kartBetInputEl.value : 0);

  if (kartModeBotBtn) kartModeBotBtn.classList.toggle('is-active', isBot);
  if (kartModePlayersBtn) kartModePlayersBtn.classList.toggle('is-active', !isBot);
  if (kartOpponentPickerEl) kartOpponentPickerEl.hidden = isBot;
  if (kartBetBalanceEl) kartBetBalanceEl.textContent = String(balance);
  if (kartBetEachEl) kartBetEachEl.textContent = String(bet);
  if (kartBetPotEl) kartBetPotEl.textContent = String(bet * 2);
  if (kartBetPotBoxEl) kartBetPotBoxEl.hidden = bet <= 0;

  if (kartBotLimitNoteEl) {
    if (isBot) {
      kartBotLimitNoteEl.hidden = false;
      kartBotLimitNoteEl.textContent = nextTier
        ? `🤖 Maks innsats mot Robot-fører: ${botMax} 🪙 (øker til ${nextTier.maxBet} 🪙 ved lvl ${nextTier.level}).`
        : `🤖 Maks innsats mot Robot-fører: ${botMax} 🪙.`;
    } else {
      kartBotLimitNoteEl.hidden = true;
    }
  }

  kartBetPresetBtns.forEach((btn) => {
    const val = sanitizeKartBet(btn.dataset.bet);
    btn.classList.toggle('is-active', val === bet);
    btn.disabled = val > balance || (isBot && val > botMax);
  });

  const tooHighBalance = bet > balance;
  const tooHighBotCap = isBot && bet > botMax;
  const missingOpponent = !isBot && !kartBetContext.oppId;

  if (kartBetErrorEl) {
    if (tooHighBalance) {
      kartBetErrorEl.hidden = false;
      kartBetErrorEl.textContent = `Du har bare ${balance} mynter.`;
    } else if (tooHighBotCap) {
      kartBetErrorEl.hidden = false;
      kartBetErrorEl.textContent = `Maks innsats mot Robot-fører er ${botMax} mynter.`;
    } else if (missingOpponent) {
      kartBetErrorEl.hidden = false;
      kartBetErrorEl.textContent = 'Velg en spiller over (eller bytt til Robot-fører).';
    } else {
      kartBetErrorEl.hidden = true;
    }
  }
  if (kartBetConfirmBtn) {
    kartBetConfirmBtn.disabled = tooHighBalance || tooHighBotCap || missingOpponent;
    if (isBot) {
      kartBetConfirmBtn.textContent = bet > 0 ? `🏁 Legg ${bet} 🪙 & kjør!` : '🤖 Kjør gratis!';
    } else if (isCounter) {
      kartBetConfirmBtn.textContent = bet > 0 ? `⇄ Foreslå ${bet} 🪙 hver` : '⇄ Foreslå gratis race';
    } else {
      kartBetConfirmBtn.textContent = bet > 0 ? `📨 Utfordre (${bet} 🪙 hver)` : '📨 Utfordre (Gratis)';
    }
  }
}

function openKartBetModal({ mode = 'bot', oppId = null, oppName = 'Robot-fører', defaultBet = 10, isCounterOffer = false } = {}) {
  if (arcadeOpen) closeArcade();
  if (playersModalOpen) closePlayersModal();
  if (friendsModalOpen) closeFriendsModal();
  if (menuOpen) closeMenuModal();
  if (gearShopOpen) closeGearShop();
  if (activeRealm === 'mall') closeMall3D();
  if (chatOpen) closeChat();
  fishing.cancel();

  const balance = Math.max(0, Math.floor(Number(state.player.coins ?? 0)));
  const botMax = getBotMaxBet(state.player.level ?? 1);
  const startCap = mode === 'bot' ? Math.min(balance, botMax) : balance;
  const startBet = Math.min(startCap, Math.max(0, Math.floor(defaultBet)));
  kartBetContext = {
    mode,
    oppId: mode === 'bot' ? null : oppId,
    oppName: mode === 'bot' ? 'Robot-fører' : oppName,
    isCounterOffer,
  };
  if (kartBetInputEl) kartBetInputEl.value = String(startBet);
  renderKartOpponentPicker();
  updateKartBetModalUI();
  kartBetOpen = true;
  if (kartBetModalEl) {
    kartBetModalEl.hidden = false;
    focusFirstInModal(kartBetModalEl, kartBetConfirmBtn);
  }
  audio.playSfx('click');
}

function closeKartBetModal() {
  kartBetOpen = false;
  kartBetContext = null;
  if (kartBetModalEl) kartBetModalEl.hidden = true;
}

function startKartRace({ mode = 'bot', oppId = null, oppName = 'Robot-fører', bet = 0, raceId = null } = {}) {
  if (playersModalOpen) closePlayersModal();
  if (friendsModalOpen) closeFriendsModal();
  if (menuOpen) closeMenuModal();
  if (kartBetOpen) closeKartBetModal();
  fishing.cancel();

  kartMode = mode;
  kartOpponentId = oppId;
  kartOpponentName = oppName;
  kartActiveBet = sanitizeKartBet(bet);
  kartActiveRaceId = raceId;
  if (kartHudPotEl) {
    if (kartActiveBet > 0) {
      kartHudPotEl.hidden = false;
      kartHudPotEl.textContent = `🏆 Pott: ${kartActiveBet * 2} 🪙`;
    } else {
      kartHudPotEl.hidden = true;
    }
  }
  activeRealm = 'gokart';
  roundActive = true;
  pressedKeys.clear();
  updateMovement();
  kartOverlayEl.hidden = false;
  audio.setMusicMode('action');
  kartGame.start({
    mode,
    oppName,
    appearance: state.player.appearance,
  });
  setStatus(
    kartActiveBet > 0
      ? `🏎️ Gokart 3D mot ${oppName}! 🏆 Pott: ${kartActiveBet * 2} mynter · ← → styr · Space turbo!`
      : `🏎️ Gokart 3D mot ${oppName}! ← → styr · Space turbo!`
  );
}

function closeKartRace(notifyOpponent = true) {
  if (notifyOpponent && kartMode === 'multiplayer' && kartOpponentId) {
    broadcastKartEvent({
      kind: 'quit',
      targetPlayerId: kartOpponentId,
      raceId: kartActiveRaceId,
    });
  }
  kartGame.stop();
  if (kartOverlayEl) kartOverlayEl.hidden = true;
  if (kartHudPotEl) kartHudPotEl.hidden = true;
  if (activeRealm === 'gokart') activeRealm = null;
  roundActive = false;
  kartOpponentId = null;
  kartActiveBet = 0;
  kartActiveRaceId = null;
  lastZoneText = '';
  audio.setMusicMode('adventure');
  if (notifyOpponent) {
    setStatus(
      nearGokartPortal
        ? '🏎️ Gokart-portalen! Trykk Enter eller Space for å kjøre Gokart 3D!'
        : 'Tilbake i byen!'
    );
  }
}

function challengePlayerToKart(targetId, targetName) {
  if (!targetId) return;
  openKartBetModal({
    mode: 'multiplayer',
    oppId: targetId,
    oppName: sanitizeDisplayName(targetName, 'Spiller'),
    defaultBet: 25,
    isCounterOffer: false,
  });
}

function sendKartChallenge(targetId, targetName, bet, isCounter = false) {
  const cleanBet = sanitizeKartBet(bet);
  const raceId = `gk-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  pendingOutgoingKart = { raceId, oppId: targetId, oppName: targetName, bet: cleanBet };
  broadcastKartEvent({
    kind: 'invite',
    targetPlayerId: targetId,
    raceId,
    bet: cleanBet,
    isCounter,
    fromName: sanitizeDisplayName(state.player.displayName, 'Spiller'),
  });
  audio.playSfx('coin');
  setStatus(
    cleanBet > 0
      ? `🏎️ Utfordret ${targetName} til Gokart (${cleanBet} 🪙 hver · pott ${cleanBet * 2} 🪙)!`
      : `🏎️ Utfordret ${targetName} til gratis Gokart 3D!`
  );
}

async function handleKartNetworkEvent(ev) {
  if (!ev || !ev.kind) return;
  const senderName = sanitizeDisplayName(ev.fromName, 'Spiller');
  if (ev.kind === 'invite') {
    if (activeRealm === 'cannon' || activeRealm === 'gokart' || activeRealm === 'slide' || activeRealm === 'loot') return;
    const bet = sanitizeKartBet(ev.bet);
    const pot = bet * 2;
    const balance = Math.max(0, Math.floor(Number(state.player.coins ?? 0)));
    const canAfford = balance >= bet;
    pendingKartInvite = { ...ev, bet };
    if (kartInviteTitleEl) {
      kartInviteTitleEl.textContent = ev.isCounter
        ? `⇄ ${senderName} foreslår ny sum!`
        : `🏎️ ${senderName} utfordrer deg i Gokart!`;
    }
    if (kartInviteTextEl) {
      kartInviteTextEl.textContent =
        bet > 0
          ? `${senderName} vil legge ${bet} mynter i potten. Godkjenn for å starte racet!`
          : `Gratis 2-runders Gokart 3D-race mot ${senderName}!`;
    }
    if (kartInvitePotBoxEl) kartInvitePotBoxEl.hidden = bet <= 0;
    if (kartInviteEachEl) kartInviteEachEl.textContent = String(bet);
    if (kartInvitePotEl) kartInvitePotEl.textContent = String(pot);
    if (kartInviteErrorEl) {
      kartInviteErrorEl.hidden = canAfford;
      if (!canAfford) kartInviteErrorEl.textContent = `Du har bare ${balance} mynter (${bet} trengs).`;
    }
    if (kartInviteAcceptBtn) kartInviteAcceptBtn.disabled = !canAfford;
    kartInviteOpen = true;
    if (kartInviteModalEl) {
      kartInviteModalEl.hidden = false;
      focusFirstInModal(kartInviteModalEl, canAfford ? kartInviteAcceptBtn : kartInviteCounterBtn);
    }
    audio.playSfx('coin');
    return;
  }
  if (ev.kind === 'accept') {
    const out = pendingOutgoingKart;
    pendingOutgoingKart = null;
    if (!out || (ev.raceId && ev.raceId !== out.raceId)) return;
    const bet = sanitizeKartBet(out.bet);
    if (bet > 0) {
      state.player.coins = Math.max(0, (state.player.coins ?? 0) - bet);
      render();
      await savePlayer(state.player);
    }
    startKartRace({ mode: 'multiplayer', oppId: ev.fromPlayerId, oppName: senderName, bet, raceId: out.raceId });
    return;
  }
  if (ev.kind === 'decline') {
    pendingOutgoingKart = null;
    setStatus(`${senderName} takket nei til Gokart-utfordringen.`);
    return;
  }
  if (activeRealm !== 'gokart' || kartMode !== 'multiplayer') return;
  if (ev.raceId && ev.raceId !== kartActiveRaceId) return;
  if (ev.kind === 'pos') {
    kartGame.setOpponentProgress({ totalU: ev.totalU, offset: ev.offset });
  } else if (ev.kind === 'finish') {
    kartGame.finishRace(false);
  } else if (ev.kind === 'quit') {
    const pot = kartActiveBet * 2;
    const stayedOpp = kartOpponentName;
    if (pot > 0) {
      state.player.coins = (state.player.coins ?? 0) + pot;
      render();
      await savePlayer(state.player);
      closeKartRace(false);
      launchConfetti();
      audio.playSfx('upgrade');
      openQuestNotice({
        icon: '🏆',
        title: `Vant potten på ${pot} 🪙!`,
        text: `${stayedOpp} forlot racet – du tar hele potten!`,
        reward: `+${pot} mynter!`,
        isComplete: true,
      });
    } else {
      closeKartRace(false);
      setStatus(`${stayedOpp} forlot Gokart-racet.`);
    }
  }
}

function syncKartControls() {
  let steer = 0;
  if (pressedKeys.has('ArrowLeft') || pressedKeys.has('KeyA')) steer -= 1;
  if (pressedKeys.has('ArrowRight') || pressedKeys.has('KeyD')) steer += 1;
  let gas = 0;
  if (pressedKeys.has('ArrowUp') || pressedKeys.has('KeyW')) gas += 1;
  if (pressedKeys.has('ArrowDown') || pressedKeys.has('KeyS')) gas -= 1;
  kartGame.setControls({ steer, gas });
}

if (kartModeBotBtn) {
  kartModeBotBtn.addEventListener('click', () => {
    if (!kartBetContext) return;
    kartBetContext.mode = 'bot';
    kartBetContext.oppId = null;
    kartBetContext.oppName = 'Robot-fører';
    const botMax = getBotMaxBet(state.player.level ?? 1);
    if (kartBetInputEl && sanitizeKartBet(kartBetInputEl.value) > botMax) {
      kartBetInputEl.value = String(botMax);
    }
    updateKartBetModalUI();
  });
}
if (kartModePlayersBtn) {
  kartModePlayersBtn.addEventListener('click', () => {
    if (!kartBetContext) return;
    kartBetContext.mode = 'multiplayer';
    const players = Array.isArray(remotePlayersList) ? remotePlayersList : [];
    if (players.length > 0 && !kartBetContext.oppId) {
      kartBetContext.oppId = players[0].playerId;
      kartBetContext.oppName = sanitizeDisplayName(players[0].displayName, 'Spiller');
    } else if (players.length === 0) {
      kartBetContext.oppId = null;
      kartBetContext.oppName = '';
    }
    renderKartOpponentPicker();
    updateKartBetModalUI();
  });
}
kartBetPresetBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    if (!kartBetInputEl || btn.disabled) return;
    kartBetInputEl.value = btn.dataset.bet || '0';
    updateKartBetModalUI();
  });
});
if (kartBetInputEl) kartBetInputEl.addEventListener('input', updateKartBetModalUI);
if (kartBetCancelBtn) kartBetCancelBtn.addEventListener('click', closeKartBetModal);
if (kartBetModalEl) {
  kartBetModalEl.addEventListener('click', (e) => {
    if (e.target === kartBetModalEl) closeKartBetModal();
  });
}
if (kartBetConfirmBtn) {
  kartBetConfirmBtn.addEventListener('click', async () => {
    const ctx = kartBetContext;
    if (!ctx) return;
    const bet = sanitizeKartBet(kartBetInputEl ? kartBetInputEl.value : 0);
    const balance = state.player.coins ?? 0;
    const botMax = getBotMaxBet(state.player.level ?? 1);
    if (bet > balance || (ctx.mode === 'bot' && bet > botMax) || (ctx.mode !== 'bot' && !ctx.oppId)) {
      updateKartBetModalUI();
      return;
    }
    closeKartBetModal();
    if (ctx.mode === 'bot') {
      if (bet > 0) {
        state.player.coins = (state.player.coins ?? 0) - bet;
        render();
        await savePlayer(state.player);
      }
      startKartRace({ mode: 'bot', bet });
    } else {
      sendKartChallenge(ctx.oppId, ctx.oppName, bet, Boolean(ctx.isCounterOffer));
    }
  });
}
if (kartInviteDeclineBtn) {
  kartInviteDeclineBtn.addEventListener('click', () => {
    const inv = pendingKartInvite;
    kartInviteOpen = false;
    pendingKartInvite = null;
    if (kartInviteModalEl) kartInviteModalEl.hidden = true;
    if (inv) {
      broadcastKartEvent({
        kind: 'decline',
        targetPlayerId: inv.fromPlayerId,
        raceId: inv.raceId,
        fromName: sanitizeDisplayName(state.player.displayName, 'Spiller'),
      });
    }
  });
}
if (kartInviteCounterBtn) {
  kartInviteCounterBtn.addEventListener('click', () => {
    const inv = pendingKartInvite;
    kartInviteOpen = false;
    pendingKartInvite = null;
    if (kartInviteModalEl) kartInviteModalEl.hidden = true;
    if (!inv) return;
    openKartBetModal({
      mode: 'multiplayer',
      oppId: inv.fromPlayerId,
      oppName: sanitizeDisplayName(inv.fromName, 'Spiller'),
      defaultBet: inv.bet || 10,
      isCounterOffer: true,
    });
  });
}
if (kartInviteAcceptBtn) {
  kartInviteAcceptBtn.addEventListener('click', async () => {
    const inv = pendingKartInvite;
    if (!inv) return;
    const bet = sanitizeKartBet(inv.bet);
    if ((state.player.coins ?? 0) < bet) {
      if (kartInviteErrorEl) {
        kartInviteErrorEl.hidden = false;
        kartInviteErrorEl.textContent = `Du har ikke nok mynter (${state.player.coins ?? 0} 🪙).`;
      }
      return;
    }
    kartInviteOpen = false;
    pendingKartInvite = null;
    if (kartInviteModalEl) kartInviteModalEl.hidden = true;
    if (bet > 0) {
      state.player.coins = (state.player.coins ?? 0) - bet;
      render();
      await savePlayer(state.player);
    }
    broadcastKartEvent({
      kind: 'accept',
      targetPlayerId: inv.fromPlayerId,
      raceId: inv.raceId,
      bet,
      fromName: sanitizeDisplayName(state.player.displayName, 'Spiller'),
    });
    startKartRace({ mode: 'multiplayer', oppId: inv.fromPlayerId, oppName: sanitizeDisplayName(inv.fromName, 'Spiller'), bet, raceId: inv.raceId });
  });
}
if (exitKartBtn) {
  exitKartBtn.addEventListener('click', () => {
    exitKartBtn.blur();
    closeKartRace(true);
  });
}
if (kartBoostBtn) {
  kartBoostBtn.addEventListener('click', () => {
    kartBoostBtn.blur();
    kartGame.triggerBoost();
  });
}
function bindKartHoldBtn(btn, keyCode) {
  if (!btn) return;
  const down = (e) => {
    e.preventDefault();
    pressedKeys.add(keyCode);
    syncKartControls();
  };
  const up = () => {
    pressedKeys.delete(keyCode);
    syncKartControls();
  };
  btn.addEventListener('pointerdown', down);
  btn.addEventListener('pointerup', up);
  btn.addEventListener('pointerleave', up);
  btn.addEventListener('pointercancel', up);
}
bindKartHoldBtn(kartLeftBtn, 'ArrowLeft');
bindKartHoldBtn(kartRightBtn, 'ArrowRight');

// --- Escape Room (uendelig gjenspillbare, adaptive gåter for 1 eller flere spillere!) ---
const escapeSetupModalEl = document.getElementById('escape-setup-modal');
const escapeSetupCloseBtn = document.getElementById('escape-setup-close-btn');
const escapeSkillSubtitleEl = document.getElementById('escape-skill-subtitle');
const escapeModeSoloBtn = document.getElementById('escape-mode-solo-btn');
const escapeModeCoopBtn = document.getElementById('escape-mode-coop-btn');
const escapeCoopPickerEl = document.getElementById('escape-coop-picker');
const escapeCoopListEl = document.getElementById('escape-coop-list');
const escapeRoomCardsEl = document.getElementById('escape-room-cards');
const escapeDiffBtns = Array.from(document.querySelectorAll('#escape-diff-btns button'));
const escapeSetupNoteEl = document.getElementById('escape-setup-note');
const escapeStartBtn = document.getElementById('escape-start-btn');

const escapeInviteModalEl = document.getElementById('escape-invite-modal');
const escapeInviteTitleEl = document.getElementById('escape-invite-title');
const escapeInviteTextEl = document.getElementById('escape-invite-text');
const escapeInviteDeclineBtn = document.getElementById('escape-invite-decline-btn');
const escapeInviteAcceptBtn = document.getElementById('escape-invite-accept-btn');

const escapeOverlayEl = document.getElementById('escape-overlay');
const escapeStageEl = document.getElementById('escape-stage');
const escapeChamberEl = document.getElementById('escape-chamber');
const escapeRoomNameEl = document.getElementById('escape-room-name');
const escapeTierBadgeEl = document.getElementById('escape-tier-badge');
const escapeCoopBadgeEl = document.getElementById('escape-coop-badge');
const escapeNearLabelEl = document.getElementById('escape-near-label');
const escapeCluesPillEl = document.getElementById('escape-clues-pill');
const escapeStagePillEl = document.getElementById('escape-stage-pill');
const escapeTimerPillEl = document.getElementById('escape-timer-pill');
const escapeHintBtn = document.getElementById('escape-hint-btn');
const escapeExitBtn = document.getElementById('escape-exit-btn');
const escapeProgressBarEl = document.getElementById('escape-progress-bar');
const escapeRoomToastEl = document.getElementById('escape-room-toast');
const escapeClueCardEl = document.getElementById('escape-clue-card');
const escapeClueTitleEl = document.getElementById('escape-clue-title');
const escapeClueTextEl = document.getElementById('escape-clue-text');
const escapeClueCloseBtn = document.getElementById('escape-clue-close-btn');
const escapePuzzlePanelEl = document.getElementById('escape-puzzle-panel');
const escapePuzzleCloseBtn = document.getElementById('escape-puzzle-close-btn');
const escapeControlsHintEl = document.getElementById('escape-controls-hint');
const escapeStageTitleEl = document.getElementById('escape-stage-title');
const escapeStagePromptEl = document.getElementById('escape-stage-prompt');
const escapeStageBodyEl = document.getElementById('escape-stage-body');
const escapeHintBoxEl = document.getElementById('escape-hint-box');
const escapeFeedbackEl = document.getElementById('escape-feedback');

let escapeSetupOpen = false;
let escapeInviteOpen = false;
let escapePuzzleOpen = false;
let pendingEscapeInvite = null;
let escapeSetupState = { mode: 'solo', roomId: 'pharaoh', tierChoice: 'auto', oppId: null, oppName: '' };
let activeEscapeRun = null;
let escapeStageIdx = 0;
let escapeTimeLeft = 0;
let escapeTimerId = null;
let escapeFinishTimerId = null;
let escapeToastTimerId = null;
let escapeMistakes = 0;
let escapeHintsUsed = 0;
let escapeCoopPartnerId = null;
let escapeCoopPartnerName = '';
let escapeRunId = null;

const escapeWorld = createLazyGame(() => createEscapeWorld3D(escapeStageEl, {
  onMove: (x, z) => {
    if (activeRealm === 'escape' && escapeCoopPartnerId && escapeRunId) {
      broadcastEscapeEvent({
        kind: 'pos',
        targetPlayerId: escapeCoopPartnerId,
        runId: escapeRunId,
        x,
        z,
      });
    }
  },
}), ['start', 'buildLobby', 'buildRoom']);

function showEscapeRoomToast(msg, ms = 2400) {
  if (!escapeRoomToastEl) return;
  if (escapeToastTimerId) clearTimeout(escapeToastTimerId);
  escapeRoomToastEl.textContent = msg;
  escapeRoomToastEl.hidden = false;
  escapeToastTimerId = setTimeout(() => {
    escapeRoomToastEl.hidden = true;
  }, ms);
}

function syncEscapeMove() {
  if (escapePuzzleOpen) {
    escapeWorld.setMovement(0, 0);
    return;
  }
  let dx = 0;
  let dz = 0;
  if (pressedKeys.has('ArrowLeft') || pressedKeys.has('KeyA')) dx -= 1;
  if (pressedKeys.has('ArrowRight') || pressedKeys.has('KeyD')) dx += 1;
  if (pressedKeys.has('ArrowUp') || pressedKeys.has('KeyW')) dz -= 1;
  if (pressedKeys.has('ArrowDown') || pressedKeys.has('KeyS')) dz += 1;
  escapeWorld.setMovement(dx, dz);
}

function openEscapePuzzle(stationIdx = null) {
  if (!activeEscapeRun) return;
  const idx = stationIdx === null ? escapeStageIdx : stationIdx;
  if (idx < escapeStageIdx) {
    showEscapeRoomToast('✅ Denne låsen er allerede åpnet!');
    audio.playSfx('click');
    return;
  }
  if (idx > escapeStageIdx) {
    showEscapeRoomToast(`🔒 Lås opp Lås ${escapeStageIdx + 1} først!`);
    audio.playSfx('miss');
    return;
  }
  escapePuzzleOpen = true;
  pressedKeys.clear();
  escapeWorld.setMovement(0, 0);
  if (escapePuzzlePanelEl) escapePuzzlePanelEl.hidden = false;
  renderCurrentEscapeStage();
  audio.playSfx('click');
}

function closeEscapePuzzle() {
  escapePuzzleOpen = false;
  if (escapePuzzlePanelEl) escapePuzzlePanelEl.hidden = true;
}

function updateEscapeCluesBadge() {
  if (!escapeCluesPillEl) return;
  escapeCluesPillEl.textContent = `🔍 ${escapeWorld.getDiscoveredCluesCount()}/${escapeWorld.getTotalCluesCount() || 3}`;
}

function inspectEscapeClue(clue) {
  if (!clue) return;
  const isNew = escapeWorld.markClueDiscovered(clue.id);
  updateEscapeCluesBadge();
  if (isNew) {
    audio.playSfx('coin');
  } else {
    audio.playSfx('click');
  }
  if (escapeClueTitleEl) escapeClueTitleEl.textContent = `${clue.icon} ${clue.name} (Lås ${clue.lockIdx + 1})`;
  if (escapeClueTextEl) escapeClueTextEl.textContent = clue.text;
  if (escapeClueCardEl) escapeClueCardEl.hidden = false;
}

function triggerEscapeInteract() {
  const prox = escapeWorld.getProximity();
  if (activeRealm === 'escape-lobby') {
    if (prox?.kind === 'door') {
      openEscapeSetupModal({ mode: 'solo', roomId: prox.door.id });
    } else if (prox?.kind === 'exit') {
      closeEscapeLobby3D();
    } else {
      showEscapeRoomToast('Gå bort til en av dørene – eller klikk direkte på den!');
    }
    return;
  }
  if (activeRealm === 'escape') {
    if (prox?.kind === 'clue') {
      inspectEscapeClue(prox.clue);
    } else if (prox?.kind === 'station') {
      openEscapePuzzle(prox.station.index);
    } else if (activeEscapeRun && escapeStageIdx < activeEscapeRun.stages.length) {
      openEscapePuzzle(escapeStageIdx);
    }
  }
}

function applyEscapeLobbyChrome() {
  closeEscapePuzzle();
  if (escapeClueCardEl) escapeClueCardEl.hidden = true;
  if (escapeChamberEl) escapeChamberEl.className = 'hud-card escape-hud-bar';
  if (escapeRoomNameEl) escapeRoomNameEl.textContent = '🔐 Escape Room-lobby';
  if (escapeTierBadgeEl) escapeTierBadgeEl.hidden = true;
  if (escapeCoopBadgeEl) escapeCoopBadgeEl.hidden = true;
  if (escapeCluesPillEl) escapeCluesPillEl.hidden = true;
  if (escapeStagePillEl) escapeStagePillEl.hidden = true;
  if (escapeTimerPillEl) escapeTimerPillEl.hidden = true;
  if (escapeHintBtn) escapeHintBtn.hidden = true;
  if (escapeProgressBarEl) escapeProgressBarEl.hidden = true;
  if (escapeNearLabelEl) escapeNearLabelEl.hidden = false;
  if (escapeExitBtn) escapeExitBtn.textContent = '🚪 Ut til byen';
  if (escapeControlsHintEl) {
    escapeControlsHintEl.textContent =
      'Piltaster / WASD: gå i 3D-lobbyen · Space / Enter / klikk på en dør: velg rom & vanskelighetsgrad · Esc: ut til byen';
  }
}

function openEscapeLobby3D() {
  if (activeRealm && activeRealm !== 'escape-lobby') return;
  if (menuOpen) closeMenuModal();
  if (questsOpen) closeQuestsModal();
  if (characterOpen) closeCharacterModal();
  if (decorOpen) closeDecorModal();
  if (marketOpen) closeMarket();
  if (gearShopOpen) closeGearShop();
  if (casinoOpen) closeCasino();
  if (arcadeOpen) closeArcade();
  if (npcOpen) closeNpcModal();
  if (chatOpen) closeChat();
  fishing.cancel();

  pressedKeys.clear();
  updateMovement();
  activeRealm = 'escape-lobby';
  roundActive = false;
  applyEscapeLobbyChrome();
  if (escapeOverlayEl) escapeOverlayEl.hidden = false;
  escapeWorld.buildLobby();
  escapeWorld.setPartner(false);
  escapeWorld.start(state.player.appearance, getEquipped());
  showEscapeRoomToast('Velkommen til Escape Room-lobbyen! Gå til eller klikk på en dør 🚪', 3400);
  audio.playSfx('click');
}

function closeEscapeLobby3D() {
  if (activeRealm !== 'escape-lobby') return;
  closeEscapeSetupModal();
  closeEscapePuzzle();
  pressedKeys.clear();
  escapeWorld.stop();
  if (escapeOverlayEl) escapeOverlayEl.hidden = true;
  activeRealm = null;
  roundActive = false;
  lastZoneText = '';
  audio.playSfx('click');
  setStatus('Tilbake i byen!');
}

function setEscapeFeedback(msg, kind = '') {
  if (!escapeFeedbackEl) return;
  escapeFeedbackEl.textContent = msg || '';
  escapeFeedbackEl.className = `escape-feedback${kind ? ` is-${kind}` : ''}`;
}

function renderEscapeSetupUI() {
  const skill = loadEscapeSkill();
  const adaptiveTier = computeAdaptiveTier(escapeSetupState.roomId, skill);
  const effectiveTier = escapeSetupState.tierChoice === 'auto' ? adaptiveTier : Number(escapeSetupState.tierChoice);
  const effMeta = getTierMeta(effectiveTier);
  const room = getRoomById(escapeSetupState.roomId);

  if (escapeSkillSubtitleEl) {
    escapeSkillSubtitleEl.textContent = `Ferdighet: ${skill.rating}/100 · Løst: ${skill.roomsCleared} rom · Seiersrekke: ${skill.streak} 🔥`;
  }
  if (escapeModeSoloBtn) escapeModeSoloBtn.classList.toggle('is-active', escapeSetupState.mode === 'solo');
  if (escapeModeCoopBtn) escapeModeCoopBtn.classList.toggle('is-active', escapeSetupState.mode === 'coop');
  if (escapeCoopPickerEl) escapeCoopPickerEl.hidden = escapeSetupState.mode !== 'coop';

  if (escapeCoopListEl && escapeSetupState.mode === 'coop') {
    escapeCoopListEl.innerHTML = '';
    const players = Array.isArray(remotePlayersList) ? remotePlayersList : [];
    if (players.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'cannon-picker-empty';
      empty.textContent = 'Ingen andre online akkurat nå – spill alene eller vent på en venn!';
      escapeCoopListEl.appendChild(empty);
    } else {
      for (const p of players) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'choice-btn';
        const nm = sanitizeDisplayName(p.displayName, 'Spiller');
        b.classList.toggle('is-active', escapeSetupState.oppId === p.playerId);
        b.textContent = `🟢 ${nm}`;
        b.addEventListener('click', () => {
          escapeSetupState.oppId = p.playerId;
          escapeSetupState.oppName = nm;
          renderEscapeSetupUI();
        });
        escapeCoopListEl.appendChild(b);
      }
    }
  }

  if (escapeRoomCardsEl) {
    escapeRoomCardsEl.innerHTML = '';
    for (const r of ESCAPE_ROOMS) {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = `escape-room-card${r.id === escapeSetupState.roomId ? ' is-selected' : ''}`;
      const best = skill.bestTimes[r.id];
      const rTier = getTierMeta(computeAdaptiveTier(r.id, skill));
      card.innerHTML =
        `<span class="room-icon">${r.icon}</span>` +
        `<span class="room-name">${r.name}</span>` +
        `<span class="room-desc">${r.description}</span>` +
        `<span class="room-meta">Adaptiv: ${rTier.icon} ${rTier.label}${best ? ` · Beste: ${best}s` : ''}</span>`;
      card.addEventListener('click', () => {
        escapeSetupState.roomId = r.id;
        audio.playSfx('click');
        renderEscapeSetupUI();
      });
      escapeRoomCardsEl.appendChild(card);
    }
  }

  escapeDiffBtns.forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.tier === String(escapeSetupState.tierChoice));
  });

  const rewardCoins = Math.round(room.baseCoins * effMeta.rewardMult);
  const rewardXp = Math.round(room.baseXp * effMeta.rewardMult);
  if (escapeSetupNoteEl) {
    escapeSetupNoteEl.hidden = false;
    escapeSetupNoteEl.textContent =
      `${effMeta.icon} ${effMeta.label}: ${effMeta.stages} nye gåter · ${effMeta.timeSec} sek · Belønning: +${rewardCoins} 🪙 & +${rewardXp} XP!`;
  }
  if (escapeStartBtn) {
    const missingPartner = escapeSetupState.mode === 'coop' && !escapeSetupState.oppId;
    escapeStartBtn.disabled = missingPartner;
    escapeStartBtn.textContent =
      escapeSetupState.mode === 'coop'
        ? `📨 Inviter til ${room.icon} ${room.name}!`
        : `🔐 Start ${room.icon} ${room.name}!`;
  }
}

function openEscapeSetupModal({ mode = 'solo', oppId = null, oppName = '', roomId = null } = {}) {
  if (playersModalOpen) closePlayersModal();
  if (friendsModalOpen) closeFriendsModal();
  if (menuOpen) closeMenuModal();
  if (chatOpen) closeChat();
  fishing.cancel();

  escapeSetupState = {
    mode,
    roomId: roomId || escapeSetupState.roomId || 'pharaoh',
    tierChoice: 'auto',
    oppId: mode === 'coop' ? oppId : null,
    oppName: mode === 'coop' ? oppName : '',
  };
  renderEscapeSetupUI();
  escapeSetupOpen = true;
  if (escapeSetupModalEl) {
    escapeSetupModalEl.hidden = false;
    focusFirstInModal(escapeSetupModalEl, escapeStartBtn);
  }
  audio.playSfx('click');
}

function closeEscapeSetupModal() {
  escapeSetupOpen = false;
  if (escapeSetupModalEl) escapeSetupModalEl.hidden = true;
}

function stopEscapeTimer() {
  if (escapeTimerId) {
    clearInterval(escapeTimerId);
    escapeTimerId = null;
  }
}

function renderEscapeProgress() {
  if (!activeEscapeRun || !escapeProgressBarEl) return;
  escapeProgressBarEl.innerHTML = '';
  for (let i = 0; i < activeEscapeRun.stages.length; i += 1) {
    const dot = document.createElement('div');
    dot.className = 'escape-dot';
    if (i < escapeStageIdx) dot.classList.add('is-done');
    else if (i === escapeStageIdx) dot.classList.add('is-current');
    escapeProgressBarEl.appendChild(dot);
  }
  if (escapeStagePillEl) {
    escapeStagePillEl.textContent = `Lås ${Math.min(escapeStageIdx + 1, activeEscapeRun.stages.length)}/${activeEscapeRun.stages.length}`;
  }
}

function advanceEscapeStage(broadcast = true) {
  if (!activeEscapeRun) return;
  audio.playSfx('coin');
  setEscapeFeedback('🔓 Lås åpnet! Bra jobba!', 'ok');
  escapeStageIdx += 1;
  escapeWorld.updateSolvedCount(escapeStageIdx);
  renderEscapeProgress();
  if (broadcast && escapeCoopPartnerId) {
    broadcastEscapeEvent({
      kind: 'stage',
      targetPlayerId: escapeCoopPartnerId,
      runId: escapeRunId,
      stageIdx: escapeStageIdx,
    });
  }
  if (escapeStageIdx >= activeEscapeRun.stages.length) {
    stopEscapeTimer();
    closeEscapePuzzle();
    showEscapeRoomToast('🎉 Alle låsene er åpne! Utgangsdøren svinger opp!', 2400);
    if (escapeFinishTimerId) clearTimeout(escapeFinishTimerId);
    escapeFinishTimerId = setTimeout(() => {
      escapeFinishTimerId = null;
      if (activeEscapeRun) finishEscapeRun(true);
    }, 1550);
    return;
  }
  setTimeout(() => {
    closeEscapePuzzle();
    if (activeEscapeRun) {
      showEscapeRoomToast(`🔓 Lås åpnet! Gå til Lås ${escapeStageIdx + 1}!`, 2600);
    }
  }, 500);
}

async function finishEscapeRun(won) {
  if (!activeEscapeRun) return;
  const run = activeEscapeRun;
  const timeUsed = Math.max(1, run.timeLimitSec - escapeTimeLeft);
  if (escapeFinishTimerId) {
    clearTimeout(escapeFinishTimerId);
    escapeFinishTimerId = null;
  }
  stopEscapeTimer();
  closeEscapePuzzle();
  escapeWorld.stop();
  escapeWorld.setPartner(false);
  activeEscapeRun = null;
  escapeCoopPartnerId = null;
  escapeRunId = null;
  if (escapeOverlayEl) escapeOverlayEl.hidden = true;
  if (activeRealm === 'escape' || activeRealm === 'escape-lobby') activeRealm = null;
  roundActive = false;
  lastZoneText = '';

  const res = updateEscapeSkillAfterRun({
    roomId: run.room.id,
    won,
    timeUsedSec: timeUsed,
    timeLimitSec: run.timeLimitSec,
    mistakes: escapeMistakes,
    hintsUsed: escapeHintsUsed,
  });
  const nextMeta = getTierMeta(res.nextTier);
  const adaptedNote =
    res.nextTier > res.prevTier
      ? `📈 Vanskelighetsgrad økte til ${nextMeta.icon} ${nextMeta.label}!`
      : res.nextTier < res.prevTier
        ? `📉 Vanskelighetsgrad tilpasset til ${nextMeta.icon} ${nextMeta.label}.`
        : `Neste nivå: ${nextMeta.icon} ${nextMeta.label}`;

  if (won) {
    state.player.coins = (state.player.coins ?? 0) + run.rewardCoins;
    grantXp(run.rewardXp, true);
    render();
    await savePlayer(state.player);
    launchConfetti();
    audio.playSfx('upgrade');
    openQuestNotice({
      icon: '🎉',
      title: `Rømte fra ${run.room.name}!`,
      text: `Du åpnet alle ${run.stages.length} låsene på ${timeUsed} sek (${escapeMistakes} feil, ${escapeHintsUsed} hint).\n${adaptedNote}`,
      reward: `+${run.rewardCoins} mynter & +${run.rewardXp} XP!`,
      isComplete: true,
    });
  } else {
    audio.playSfx('miss');
    openQuestNotice({
      icon: '⏱️',
      title: 'Tiden rant ut!',
      text: `Nye gåter er klare når du vil prøve igjen!\n${adaptedNote}`,
      reward: 'Prøv en ny runde!',
      isComplete: false,
    });
  }
}

function closeEscapeRun(notifyPartner = true, returnToLobby = true) {
  if (notifyPartner && escapeCoopPartnerId) {
    broadcastEscapeEvent({
      kind: 'quit',
      targetPlayerId: escapeCoopPartnerId,
      runId: escapeRunId,
    });
  }
  if (escapeFinishTimerId) {
    clearTimeout(escapeFinishTimerId);
    escapeFinishTimerId = null;
  }
  stopEscapeTimer();
  closeEscapePuzzle();
  activeEscapeRun = null;
  escapeCoopPartnerId = null;
  escapeRunId = null;
  roundActive = false;
  lastZoneText = '';
  if (returnToLobby) {
    activeRealm = 'escape-lobby';
    applyEscapeLobbyChrome();
    if (escapeOverlayEl) escapeOverlayEl.hidden = false;
    escapeWorld.buildLobby();
    escapeWorld.setPartner(false);
    escapeWorld.start(state.player.appearance, getEquipped());
    showEscapeRoomToast('Tilbake i Escape Room-lobbyen! Velg et nytt rom 🚪', 2600);
  } else {
    escapeWorld.stop();
    escapeWorld.setPartner(false);
    if (escapeOverlayEl) escapeOverlayEl.hidden = true;
    if (activeRealm === 'escape' || activeRealm === 'escape-lobby') activeRealm = null;
    setStatus('Tilbake i byen!');
  }
}

function renderCurrentEscapeStage() {
  if (!activeEscapeRun || !escapeStageBodyEl) return;
  const stage = activeEscapeRun.stages[escapeStageIdx];
  if (!stage) return;

  renderEscapeProgress();
  if (escapeStageTitleEl) escapeStageTitleEl.textContent = stage.title;
  if (escapeStagePromptEl) escapeStagePromptEl.textContent = stage.prompt;
  if (escapeHintBoxEl) {
    escapeHintBoxEl.hidden = true;
    escapeHintBoxEl.textContent = '';
  }
  setEscapeFeedback('');
  escapeStageBodyEl.innerHTML = '';

  if (stage.type === 'cipher') {
    const clues = document.createElement('div');
    clues.className = 'escape-clues';
    for (const c of stage.clues) {
      const chip = document.createElement('div');
      chip.className = 'escape-clue-chip';
      chip.textContent = c;
      clues.appendChild(chip);
    }
    const row = document.createElement('div');
    row.className = 'escape-code-row';
    const input = document.createElement('input');
    input.type = 'text';
    input.inputMode = 'numeric';
    input.maxLength = stage.digits;
    input.placeholder = '?'.repeat(stage.digits);
    input.className = 'escape-code-input';
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = '🔓 Lås opp';
    const check = () => {
      const val = String(input.value || '').trim();
      if (val === stage.answer) {
        advanceEscapeStage(true);
      } else {
        escapeMistakes += 1;
        audio.playSfx('miss');
        setEscapeFeedback('Feil kode – sjekk ledetrådene igjen!', 'error');
        input.value = '';
        input.focus();
      }
    };
    btn.addEventListener('click', check);
    input.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') e.stopPropagation();
      if (e.key === 'Enter') {
        e.preventDefault();
        check();
      }
    });
    row.append(input, btn);
    escapeStageBodyEl.append(clues, row);
    setTimeout(() => input.focus(), 60);
    return;
  }

  if (stage.type === 'word') {
    const scr = document.createElement('div');
    scr.className = 'escape-scrambled';
    scr.textContent = stage.scrambled;
    const row = document.createElement('div');
    row.className = 'escape-code-row';
    const input = document.createElement('input');
    input.type = 'text';
    input.maxLength = stage.answer.length;
    input.placeholder = 'Skriv ordet...';
    input.className = 'escape-code-input';
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = '🔓 Sjekk ord';
    const check = () => {
      const val = String(input.value || '').trim().toUpperCase();
      if (val === stage.answer.toUpperCase()) {
        advanceEscapeStage(true);
      } else {
        escapeMistakes += 1;
        audio.playSfx('miss');
        setEscapeFeedback('Ikke helt riktig ord – prøv igjen!', 'error');
        input.focus();
      }
    };
    btn.addEventListener('click', check);
    input.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') e.stopPropagation();
      if (e.key === 'Enter') {
        e.preventDefault();
        check();
      }
    });
    row.append(input, btn);
    escapeStageBodyEl.append(scr, row);
    setTimeout(() => input.focus(), 60);
    return;
  }

  if (stage.type === 'sequence') {
    const grid = document.createElement('div');
    grid.className = 'escape-seq-grid';
    let playing = false;
    let playerIdx = 0;
    const padBtns = stage.pads.map((pad, idx) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'escape-seq-pad';
      b.style.background = pad.hex;
      b.textContent = pad.icon;
      b.addEventListener('click', () => {
        if (playing) return;
        b.classList.add('is-lit');
        setTimeout(() => b.classList.remove('is-lit'), 180);
        if (idx === stage.sequence[playerIdx]) {
          audio.playSfx('click');
          playerIdx += 1;
          setEscapeFeedback(`Riktig! (${playerIdx}/${stage.sequence.length})`, 'ok');
          if (playerIdx >= stage.sequence.length) {
            advanceEscapeStage(true);
          }
        } else {
          escapeMistakes += 1;
          audio.playSfx('miss');
          playerIdx = 0;
          setEscapeFeedback('Feil rekkefølge – se sekvensen på nytt!', 'error');
          setTimeout(playSeq, 650);
        }
      });
      grid.appendChild(b);
      return b;
    });
    const replayBtn = document.createElement('button');
    replayBtn.type = 'button';
    replayBtn.className = 'secondary-btn';
    replayBtn.textContent = '▶️ Vis sekvens igjen';
    const playSeq = () => {
      if (playing || !activeEscapeRun) return;
      playing = true;
      playerIdx = 0;
      setEscapeFeedback('Følg med på lysene...');
      stage.sequence.forEach((padIndex, step) => {
        setTimeout(() => {
          const b = padBtns[padIndex];
          if (!b) return;
          b.classList.add('is-lit');
          audio.playSfx('click');
          setTimeout(() => b.classList.remove('is-lit'), 320);
          if (step === stage.sequence.length - 1) {
            setTimeout(() => {
              playing = false;
              setEscapeFeedback('Din tur! Trykk i samme rekkefølge.');
            }, 380);
          }
        }, step * 540 + 250);
      });
    };
    replayBtn.addEventListener('click', playSeq);
    escapeStageBodyEl.append(grid, replayBtn);
    setTimeout(playSeq, 280);
    return;
  }

  if (stage.type === 'switches') {
    const size = stage.size;
    const gridState = [...stage.initialGrid];
    const grid = document.createElement('div');
    grid.className = 'escape-switches-grid';
    grid.style.gridTemplateColumns = `repeat(${size}, 1fr)`;
    const btns = [];
    const syncGrid = () => {
      gridState.forEach((on, i) => {
        btns[i].classList.toggle('is-on', on);
        btns[i].textContent = on ? '☀️' : '🌙';
      });
    };
    for (let i = 0; i < gridState.length; i += 1) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'escape-switch-btn';
      b.addEventListener('click', () => {
        const r = Math.floor(i / size);
        const c = i % size;
        const coords = [[r, c], [r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]];
        for (const [nr, nc] of coords) {
          if (nr >= 0 && nr < size && nc >= 0 && nc < size) {
            gridState[nr * size + nc] = !gridState[nr * size + nc];
          }
        }
        audio.playSfx('click');
        syncGrid();
        if (gridState.every(Boolean)) {
          advanceEscapeStage(true);
        }
      });
      btns.push(b);
      grid.appendChild(b);
    }
    syncGrid();
    escapeStageBodyEl.appendChild(grid);
    return;
  }

  if (stage.type === 'pairs') {
    const grid = document.createElement('div');
    grid.className = 'escape-pairs-grid';
    if (stage.pairCount === 3) {
      grid.style.gridTemplateColumns = 'repeat(3, minmax(64px, 1fr))';
    }
    const matched = Array(stage.deck.length).fill(false);
    let flipped = [];
    let locked = false;
    const cards = stage.deck.map((sym, idx) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'escape-pair-card';
      b.textContent = '?';
      b.addEventListener('click', () => {
        if (locked || matched[idx] || flipped.includes(idx)) return;
        b.classList.add('is-open');
        b.textContent = sym;
        audio.playSfx('click');
        flipped.push(idx);
        if (flipped.length === 2) {
          const [a, c] = flipped;
          if (stage.deck[a] === stage.deck[c]) {
            matched[a] = true;
            matched[c] = true;
            cards[a].classList.add('is-matched');
            cards[c].classList.add('is-matched');
            flipped = [];
            audio.playSfx('coin');
            if (matched.every(Boolean)) advanceEscapeStage(true);
          } else {
            escapeMistakes += 1;
            locked = true;
            setTimeout(() => {
              cards[a].classList.remove('is-open');
              cards[c].classList.remove('is-open');
              cards[a].textContent = '?';
              cards[c].textContent = '?';
              flipped = [];
              locked = false;
            }, 560);
          }
        }
      });
      grid.appendChild(b);
      return b;
    });
    escapeStageBodyEl.appendChild(grid);
  }
}

function startEscapeRun({ roomId = 'pharaoh', tier = 1, seed = Date.now(), coopPartnerId = null, coopPartnerName = '', runId = null } = {}) {
  closeEscapeSetupModal();
  closeEscapePuzzle();
  const run = generateEscapeRun({ roomId, tier, seed });
  activeEscapeRun = run;
  escapeRunId = runId || run.runId;
  escapeStageIdx = 0;
  escapeTimeLeft = run.timeLimitSec;
  escapeMistakes = 0;
  escapeHintsUsed = 0;
  escapeCoopPartnerId = coopPartnerId;
  escapeCoopPartnerName = coopPartnerName;
  activeRealm = 'escape';
  roundActive = true;
  pressedKeys.clear();
  updateMovement();

  if (escapeChamberEl) {
    escapeChamberEl.className = `hud-card escape-hud-bar ${run.room.themeClass}`;
  }
  if (escapeRoomNameEl) escapeRoomNameEl.textContent = `${run.room.icon} ${run.room.name}`;
  if (escapeTierBadgeEl) {
    escapeTierBadgeEl.hidden = false;
    escapeTierBadgeEl.textContent = `${run.tierMeta.icon} ${run.tierMeta.label}`;
  }
  if (escapeCoopBadgeEl) {
    escapeCoopBadgeEl.hidden = !coopPartnerId;
    if (coopPartnerId) escapeCoopBadgeEl.textContent = `👥 Co-op: ${coopPartnerName}`;
  }
  if (escapeClueCardEl) escapeClueCardEl.hidden = true;
  if (escapeCluesPillEl) escapeCluesPillEl.hidden = false;
  if (escapeStagePillEl) escapeStagePillEl.hidden = false;
  if (escapeTimerPillEl) {
    escapeTimerPillEl.hidden = false;
    escapeTimerPillEl.textContent = `⏱️ ${escapeTimeLeft}s`;
    escapeTimerPillEl.classList.remove('is-low');
  }
  if (escapeHintBtn) escapeHintBtn.hidden = false;
  if (escapeProgressBarEl) escapeProgressBarEl.hidden = false;
  if (escapeExitBtn) escapeExitBtn.textContent = '← Lobby';
  if (escapeControlsHintEl) {
    escapeControlsHintEl.textContent =
      'Piltaster / WASD: gå rundt i 3D-rommet · Space / Enter / klikk på en glødende lås: åpne gåte · Esc: lukk';
  }
  if (escapeOverlayEl) escapeOverlayEl.hidden = false;

  const partnerEntry = coopPartnerId && Array.isArray(remotePlayersList)
    ? remotePlayersList.find((p) => p.playerId === coopPartnerId)
    : null;
  escapeWorld.buildRoom(run, 0);
  escapeWorld.setPartner(Boolean(coopPartnerId), coopPartnerName || 'Venn', partnerEntry?.appearance || {}, partnerEntry?.equipped || {});
  escapeWorld.start(state.player.appearance, getEquipped());
  updateEscapeCluesBadge();
  renderEscapeProgress();
  showEscapeRoomToast(`Utforsk rommet! Finn 🔍 ledetråder og åpne de ${run.stages.length} låsene!`, 3800);

  stopEscapeTimer();
  escapeTimerId = setInterval(() => {
    escapeTimeLeft -= 1;
    if (escapeTimerPillEl) {
      escapeTimerPillEl.textContent = `⏱️ ${Math.max(0, escapeTimeLeft)}s`;
      escapeTimerPillEl.classList.toggle('is-low', escapeTimeLeft <= 20);
    }
    if (escapeTimeLeft <= 0) {
      finishEscapeRun(false);
    }
  }, 1000);
}

function handleEscapeNetworkEvent(ev) {
  if (!ev || !ev.kind) return;
  const senderName = sanitizeDisplayName(ev.fromName, 'Spiller');
  if (ev.kind === 'invite') {
    if (activeRealm && activeRealm !== 'escape-lobby') return;
    pendingEscapeInvite = ev;
    const room = getRoomById(ev.roomId);
    const meta = getTierMeta(ev.tier);
    if (escapeInviteTitleEl) escapeInviteTitleEl.textContent = `🔐 ${senderName} inviterer til Escape Room!`;
    if (escapeInviteTextEl) {
      escapeInviteTextEl.textContent = `Bli med inn i ${room.icon} ${room.name} (${meta.icon} ${meta.label})! Dere går i samme 3D-rom og løser gåter live!`;
    }
    escapeInviteOpen = true;
    if (escapeInviteModalEl) {
      escapeInviteModalEl.hidden = false;
      focusFirstInModal(escapeInviteModalEl, escapeInviteAcceptBtn);
    }
    audio.playSfx('coin');
    return;
  }
  if (ev.kind === 'accept') {
    startEscapeRun({
      roomId: ev.roomId,
      tier: ev.tier,
      seed: ev.seed,
      coopPartnerId: ev.fromPlayerId,
      coopPartnerName: senderName,
      runId: ev.runId,
    });
    return;
  }
  if (ev.kind === 'decline') {
    setStatus(`${senderName} takket nei til Escape Room-invitasjonen.`);
    return;
  }
  if (!activeEscapeRun || (ev.runId && ev.runId !== escapeRunId)) return;
  if (ev.kind === 'pos') {
    escapeWorld.setPartnerPosition(ev.x, ev.z);
  } else if (ev.kind === 'stage') {
    if (Number(ev.stageIdx) > escapeStageIdx) {
      escapeStageIdx = Number(ev.stageIdx);
      escapeWorld.updateSolvedCount(escapeStageIdx);
      renderEscapeProgress();
      audio.playSfx('coin');
      closeEscapePuzzle();
      if (escapeStageIdx >= activeEscapeRun.stages.length) {
        stopEscapeTimer();
        showEscapeRoomToast(`🎉 ${senderName} åpnet siste lås! Utgangen svinger opp!`, 2400);
        if (escapeFinishTimerId) clearTimeout(escapeFinishTimerId);
        escapeFinishTimerId = setTimeout(() => {
          escapeFinishTimerId = null;
          if (activeEscapeRun) finishEscapeRun(true);
        }, 1550);
      } else {
        showEscapeRoomToast(`🔓 ${senderName} åpnet låsen! Gå til Lås ${escapeStageIdx + 1}!`, 2600);
      }
    }
  } else if (ev.kind === 'quit') {
    escapeCoopPartnerId = null;
    escapeWorld.setPartner(false);
    if (escapeCoopBadgeEl) escapeCoopBadgeEl.hidden = true;
    showEscapeRoomToast(`${senderName} forlot rommet – du kan fullføre alene!`, 2600);
  }
}

if (escapeSetupCloseBtn) escapeSetupCloseBtn.addEventListener('click', closeEscapeSetupModal);
if (escapeSetupModalEl) {
  escapeSetupModalEl.addEventListener('click', (e) => {
    if (e.target === escapeSetupModalEl) closeEscapeSetupModal();
  });
}
if (escapeModeSoloBtn) {
  escapeModeSoloBtn.addEventListener('click', () => {
    escapeSetupState.mode = 'solo';
    escapeSetupState.oppId = null;
    renderEscapeSetupUI();
  });
}
if (escapeModeCoopBtn) {
  escapeModeCoopBtn.addEventListener('click', () => {
    escapeSetupState.mode = 'coop';
    const players = Array.isArray(remotePlayersList) ? remotePlayersList : [];
    if (players.length > 0 && !escapeSetupState.oppId) {
      escapeSetupState.oppId = players[0].playerId;
      escapeSetupState.oppName = sanitizeDisplayName(players[0].displayName, 'Spiller');
    }
    renderEscapeSetupUI();
  });
}
escapeDiffBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    escapeSetupState.tierChoice = btn.dataset.tier || 'auto';
    audio.playSfx('click');
    renderEscapeSetupUI();
  });
});
if (escapeStartBtn) {
  escapeStartBtn.addEventListener('click', () => {
    const skill = loadEscapeSkill();
    const tier = escapeSetupState.tierChoice === 'auto'
      ? computeAdaptiveTier(escapeSetupState.roomId, skill)
      : Number(escapeSetupState.tierChoice);
    const seed = Date.now() ^ Math.floor(Math.random() * 0xffffff);
    const runId = `esc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    if (escapeSetupState.mode === 'coop') {
      if (!escapeSetupState.oppId) return;
      broadcastEscapeEvent({
        kind: 'invite',
        targetPlayerId: escapeSetupState.oppId,
        roomId: escapeSetupState.roomId,
        tier,
        seed,
        runId,
        fromName: sanitizeDisplayName(state.player.displayName, 'Spiller'),
      });
      closeEscapeSetupModal();
      setStatus(`📨 Sendte Co-op Escape Room-invitasjon til ${escapeSetupState.oppName}!`);
      return;
    }
    startEscapeRun({ roomId: escapeSetupState.roomId, tier, seed, runId });
  });
}
if (escapeInviteDeclineBtn) {
  escapeInviteDeclineBtn.addEventListener('click', () => {
    const inv = pendingEscapeInvite;
    escapeInviteOpen = false;
    pendingEscapeInvite = null;
    if (escapeInviteModalEl) escapeInviteModalEl.hidden = true;
    if (inv) {
      broadcastEscapeEvent({
        kind: 'decline',
        targetPlayerId: inv.fromPlayerId,
        runId: inv.runId,
        fromName: sanitizeDisplayName(state.player.displayName, 'Spiller'),
      });
    }
  });
}
if (escapeInviteAcceptBtn) {
  escapeInviteAcceptBtn.addEventListener('click', () => {
    const inv = pendingEscapeInvite;
    escapeInviteOpen = false;
    pendingEscapeInvite = null;
    if (escapeInviteModalEl) escapeInviteModalEl.hidden = true;
    if (!inv) return;
    broadcastEscapeEvent({
      kind: 'accept',
      targetPlayerId: inv.fromPlayerId,
      roomId: inv.roomId,
      tier: inv.tier,
      seed: inv.seed,
      runId: inv.runId,
      fromName: sanitizeDisplayName(state.player.displayName, 'Spiller'),
    });
    startEscapeRun({
      roomId: inv.roomId,
      tier: inv.tier,
      seed: inv.seed,
      coopPartnerId: inv.fromPlayerId,
      coopPartnerName: sanitizeDisplayName(inv.fromName, 'Spiller'),
      runId: inv.runId,
    });
  });
}
if (escapeStageEl) {
  escapeStageEl.addEventListener('pointerdown', (event) => {
    if (escapePuzzleOpen || escapeSetupOpen || escapeInviteOpen) return;
    if (event.target !== escapeStageEl && event.target.tagName !== 'CANVAS') return;
    const hit = escapeWorld.handlePointerClick(event.clientX, event.clientY);
    if (!hit) return;
    if (activeRealm === 'escape-lobby') {
      if (hit.kind === 'door') {
        openEscapeSetupModal({ mode: 'solo', roomId: hit.door.id });
      } else if (hit.kind === 'exit') {
        closeEscapeLobby3D();
      }
    } else if (activeRealm === 'escape') {
      if (hit.kind === 'clue') {
        inspectEscapeClue(hit.clue);
      } else if (hit.kind === 'station') {
        openEscapePuzzle(hit.station.index);
      }
    }
  });
}
if (escapeClueCloseBtn) {
  escapeClueCloseBtn.addEventListener('click', () => {
    escapeClueCloseBtn.blur();
    if (escapeClueCardEl) escapeClueCardEl.hidden = true;
  });
}
if (escapePuzzleCloseBtn) {
  escapePuzzleCloseBtn.addEventListener('click', () => {
    escapePuzzleCloseBtn.blur();
    closeEscapePuzzle();
  });
}
if (escapeHintBtn) {
  escapeHintBtn.addEventListener('click', () => {
    if (!activeEscapeRun || !escapeHintBoxEl) return;
    const stage = activeEscapeRun.stages[escapeStageIdx];
    if (!stage) return;
    if (!escapePuzzleOpen) openEscapePuzzle(escapeStageIdx);
    escapeHintsUsed += 1;
    if (activeEscapeRun.tierMeta.tier >= 3) {
      escapeTimeLeft = Math.max(5, escapeTimeLeft - 8);
    }
    escapeHintBoxEl.hidden = false;
    escapeHintBoxEl.textContent = `💡 ${stage.hint}`;
    audio.playSfx('click');
  });
}
if (escapeExitBtn) {
  escapeExitBtn.addEventListener('click', () => {
    escapeExitBtn.blur();
    if (activeRealm === 'escape') {
      closeEscapeRun(true, true);
    } else {
      closeEscapeLobby3D();
    }
  });
}

// Starter spillet, 3D-loopen og minikartet
// --- 🌴 Skattejakt på Gulløya (3D Jungel-hinderløype, solo & co-op!) ---
const jungleSetupModalEl = document.getElementById('jungle-setup-modal');
const jungleModeSoloBtn = document.getElementById('jungle-mode-solo-btn');
const jungleModeCoopBtn = document.getElementById('jungle-mode-coop-btn');
const jungleCoopPickerEl = document.getElementById('jungle-coop-picker');
const jungleCoopListEl = document.getElementById('jungle-coop-list');
const jungleSetupCloseBtn = document.getElementById('jungle-setup-close-btn');
const jungleStartBtn = document.getElementById('jungle-start-btn');
const jungleInviteModalEl = document.getElementById('jungle-invite-modal');
const jungleInviteTitleEl = document.getElementById('jungle-invite-title');
const jungleInviteTextEl = document.getElementById('jungle-invite-text');
const jungleInviteDeclineBtn = document.getElementById('jungle-invite-decline-btn');
const jungleInviteAcceptBtn = document.getElementById('jungle-invite-accept-btn');
const jungleOverlayEl = document.getElementById('jungle-overlay');
const jungleStageEl = document.getElementById('jungle-stage');
const jungleCoopBadgeEl = document.getElementById('jungle-coop-badge');
const jungleDistPillEl = document.getElementById('jungle-dist-pill');
const jungleChestsPillEl = document.getElementById('jungle-chests-pill');
const jungleCoinsPillEl = document.getElementById('jungle-coins-pill');
const jungleTimerPillEl = document.getElementById('jungle-timer-pill');
const jungleExitBtn = document.getElementById('jungle-exit-btn');
const jungleJumpBtn = document.getElementById('jungle-jump-btn');
const jungleToastEl = document.getElementById('jungle-toast');

let jungleSetupOpen = false;
let jungleInviteOpen = false;
let pendingJungleInvite = null;
let jungleSetupState = { mode: 'solo', oppId: null, oppName: '' };
let jungleCoopPartnerId = null;
let jungleCoopPartnerName = '';
let jungleRunId = null;
let jungleToastTimer = null;

function showJungleToast(msg, ms = 2200) {
  if (!jungleToastEl) return;
  if (jungleToastTimer) clearTimeout(jungleToastTimer);
  jungleToastEl.textContent = msg;
  jungleToastEl.hidden = false;
  jungleToastTimer = setTimeout(() => {
    jungleToastEl.hidden = true;
  }, ms);
}

const jungleGame = createLazyGame(() => createJungleGame3D(jungleStageEl, {
  onMove: (x, y, z) => {
    if (activeRealm === 'jungle' && jungleCoopPartnerId && jungleRunId) {
      broadcastJungleEvent({
        kind: 'pos',
        targetPlayerId: jungleCoopPartnerId,
        runId: jungleRunId,
        x,
        y,
        z,
      });
    }
  },
  onJump: () => audio.playSfx('click'),
  onBoost: () => {
    audio.playSfx('coin');
    showJungleToast('⚡ FART-BOOST!', 1200);
  },
  onHit: () => {
    audio.playSfx('miss');
    showJungleToast('🪵 Dunk! Hopp over stokken!', 1400);
  },
  onEvent: (ev) => {
    audio.playSfx('upgrade');
    if (ev?.msg) showJungleToast(ev.msg, 2400);
    if (jungleCoopPartnerId && jungleRunId && ev?.triggerId) {
      broadcastJungleEvent({
        kind: 'trigger',
        targetPlayerId: jungleCoopPartnerId,
        runId: jungleRunId,
        triggerId: ev.triggerId,
        msg: ev.msg || '',
      });
    }
  },
  onCollect: (ev) => {
    audio.playSfx('coin');
    if (ev.kind === 'chest') showJungleToast(`🏆 Skattekiste! +${ev.coins} mynter!`, 1800);
    else if (ev.kind === 'crate') showJungleToast(`🎁 Loot-kasse! +${ev.coins} mynter!`, 1200);
    else if (ev.kind === 'gem') showJungleToast(`💎 Edelsten! +${ev.coins} mynter!`, 1200);
    if (jungleCoopPartnerId && jungleRunId) {
      broadcastJungleEvent({
        kind: 'collect',
        targetPlayerId: jungleCoopPartnerId,
        runId: jungleRunId,
        lootId: ev.id,
      });
    }
  },
  onHud: (hud) => {
    if (jungleDistPillEl) jungleDistPillEl.textContent = `🏁 ${hud.distLeft}m`;
    if (jungleChestsPillEl) jungleChestsPillEl.textContent = `🏆 ${hud.chestsFound}/${hud.totalChests}`;
    if (jungleCoinsPillEl) jungleCoinsPillEl.textContent = `🪙 +${hud.coinsEarned}`;
    if (jungleTimerPillEl) {
      jungleTimerPillEl.textContent = `⏱️ ${hud.timeLeft}s`;
      jungleTimerPillEl.classList.toggle('is-low', hud.timeLeft <= 12);
    }
  },
  onFinish: (res) => {
    finishJungleRun(res, true);
  },
}), ['start']);

function syncJungleMove() {
  let dx = 0;
  let dz = 0;
  if (pressedKeys.has('ArrowLeft') || pressedKeys.has('KeyA')) dx -= 1;
  if (pressedKeys.has('ArrowRight') || pressedKeys.has('KeyD')) dx += 1;
  if (pressedKeys.has('ArrowUp') || pressedKeys.has('KeyW')) dz -= 1;
  if (pressedKeys.has('ArrowDown') || pressedKeys.has('KeyS')) dz += 1;
  jungleGame.setMovement(dx, dz);
}

function renderJungleSetupUI() {
  if (jungleModeSoloBtn) jungleModeSoloBtn.classList.toggle('is-active', jungleSetupState.mode === 'solo');
  if (jungleModeCoopBtn) jungleModeCoopBtn.classList.toggle('is-active', jungleSetupState.mode === 'coop');
  if (jungleCoopPickerEl) jungleCoopPickerEl.hidden = jungleSetupState.mode !== 'coop';
  if (jungleCoopListEl && jungleSetupState.mode === 'coop') {
    jungleCoopListEl.innerHTML = '';
    const players = Array.isArray(remotePlayersList) ? remotePlayersList : [];
    if (players.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'cannon-picker-empty';
      empty.textContent = 'Ingen andre online akkurat nå – spill alene eller vent på en venn!';
      jungleCoopListEl.appendChild(empty);
    } else {
      for (const p of players) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'choice-btn';
        const nm = sanitizeDisplayName(p.displayName, 'Spiller');
        b.classList.toggle('is-active', jungleSetupState.oppId === p.playerId);
        b.textContent = `🟢 ${nm}`;
        b.addEventListener('click', () => {
          jungleSetupState.oppId = p.playerId;
          jungleSetupState.oppName = nm;
          renderJungleSetupUI();
        });
        jungleCoopListEl.appendChild(b);
      }
    }
  }
  if (jungleStartBtn) {
    jungleStartBtn.disabled = jungleSetupState.mode === 'coop' && !jungleSetupState.oppId;
    jungleStartBtn.textContent =
      jungleSetupState.mode === 'coop' ? '📨 Inviter til Jungel-skattejakt!' : '🌴 Start Skattejakt!';
  }
}

function openJungleSetupModal({ mode = 'solo', oppId = null, oppName = '' } = {}) {
  if (playersModalOpen) closePlayersModal();
  if (friendsModalOpen) closeFriendsModal();
  if (menuOpen) closeMenuModal();
  if (chatOpen) closeChat();
  fishing.cancel();
  jungleSetupState = {
    mode,
    oppId: mode === 'coop' ? oppId : null,
    oppName: mode === 'coop' ? oppName : '',
  };
  renderJungleSetupUI();
  jungleSetupOpen = true;
  if (jungleSetupModalEl) {
    jungleSetupModalEl.hidden = false;
    focusFirstInModal(jungleSetupModalEl, jungleStartBtn);
  }
  audio.playSfx('click');
}

function closeJungleSetupModal() {
  jungleSetupOpen = false;
  if (jungleSetupModalEl) jungleSetupModalEl.hidden = true;
}

function startJungleRun({ seed = Date.now(), coopPartnerId = null, coopPartnerName = '', runId = null } = {}) {
  closeJungleSetupModal();
  jungleRunId = runId || `jng-${seed}`;
  jungleCoopPartnerId = coopPartnerId;
  jungleCoopPartnerName = coopPartnerName;
  activeRealm = 'jungle';
  roundActive = true;
  pressedKeys.clear();
  updateMovement();

  if (jungleCoopBadgeEl) {
    jungleCoopBadgeEl.hidden = !coopPartnerId;
    if (coopPartnerId) jungleCoopBadgeEl.textContent = `👥 Co-op: ${coopPartnerName}`;
  }
  if (jungleOverlayEl) jungleOverlayEl.hidden = false;
  const partnerEntry = coopPartnerId && Array.isArray(remotePlayersList)
    ? remotePlayersList.find((p) => p.playerId === coopPartnerId)
    : null;
  jungleGame.start({
    seed,
    appearance: state.player.appearance,
    equipped: getEquipped(),
    partnerActive: Boolean(coopPartnerId),
    partnerName: coopPartnerName || 'Venn',
    partnerAppearance: partnerEntry?.appearance || {},
    partnerEquipped: partnerEntry?.equipped || {},
  });
  showJungleToast('🌴 Løp gjennom jungelen! Hopp med Space over kasser og stokker!', 3200);
  audio.playSfx('click');
}

async function finishJungleRun(res, notifyPartner = true) {
  if (notifyPartner && jungleCoopPartnerId && jungleRunId) {
    broadcastJungleEvent({
      kind: 'finish',
      targetPlayerId: jungleCoopPartnerId,
      runId: jungleRunId,
      res,
    });
  }
  const wasCoop = Boolean(jungleCoopPartnerId);
  jungleGame.stop();
  jungleCoopPartnerId = null;
  jungleRunId = null;
  if (jungleOverlayEl) jungleOverlayEl.hidden = true;
  if (activeRealm === 'jungle') activeRealm = null;
  roundActive = false;
  lastZoneText = '';

  const goalBonus = res.reachedGoal ? 45 : 0;
  const coopBonus = wasCoop ? 25 : 0;
  const totalCoins = (res.coinsEarned || 0) + goalBonus + coopBonus;
  const totalWood = Math.max(0, (res.chestsFound || 0) * 3);
  const totalXp = 15 + (res.chestsFound || 0) * 14 + (res.reachedGoal ? 30 : 0) + (wasCoop ? 15 : 0);

  state.player.coins = (state.player.coins ?? 0) + totalCoins;
  state.player.wood = (state.player.wood ?? 0) + totalWood;
  grantXp(totalXp, true);
  render();
  await savePlayer(state.player);
  if (res.reachedGoal) {
    launchConfetti();
    audio.playSfx('upgrade');
  }
  openQuestNotice({
    icon: res.reachedGoal ? '🏆' : '🌴',
    title: res.reachedGoal ? 'Skatten er funnet!' : 'Skattejakt ferdig!',
    text: `Dere fant ${res.chestsFound}/${res.totalChests} store skattekister og ${res.collectedCount} loot i jungelen!${wasCoop ? '\n👥 Inkludert +25 co-op bonus!' : ''}`,
    reward: `+${totalCoins} mynter, +${totalWood} tre & +${totalXp} XP!`,
    isComplete: Boolean(res.reachedGoal),
  });
}

function closeJungleRun(notifyPartner = true) {
  if (notifyPartner && jungleCoopPartnerId && jungleRunId) {
    broadcastJungleEvent({
      kind: 'quit',
      targetPlayerId: jungleCoopPartnerId,
      runId: jungleRunId,
    });
  }
  jungleGame.stop();
  jungleCoopPartnerId = null;
  jungleRunId = null;
  if (jungleOverlayEl) jungleOverlayEl.hidden = true;
  if (activeRealm === 'jungle') activeRealm = null;
  roundActive = false;
  lastZoneText = '';
  setStatus('Tilbake på Gulløya!');
}

function handleJungleNetworkEvent(ev) {
  if (!ev || !ev.kind) return;
  const senderName = sanitizeDisplayName(ev.fromName, 'Spiller');
  if (ev.kind === 'invite') {
    if (activeRealm) return;
    pendingJungleInvite = ev;
    if (jungleInviteTitleEl) jungleInviteTitleEl.textContent = `🌴 ${senderName} inviterer til Jungel-skattejakt!`;
    if (jungleInviteTextEl) {
      jungleInviteTextEl.textContent = 'Bli med på hinderløype med palmer, kasser og skattekister på Gulløya! Dere deler samme løype live!';
    }
    jungleInviteOpen = true;
    if (jungleInviteModalEl) {
      jungleInviteModalEl.hidden = false;
      focusFirstInModal(jungleInviteModalEl, jungleInviteAcceptBtn);
    }
    audio.playSfx('coin');
    return;
  }
  if (ev.kind === 'accept') {
    startJungleRun({
      seed: ev.seed,
      coopPartnerId: ev.fromPlayerId,
      coopPartnerName: senderName,
      runId: ev.runId,
    });
    return;
  }
  if (ev.kind === 'decline') {
    setStatus(`${senderName} takket nei til Jungel-invitasjonen.`);
    return;
  }
  if (activeRealm !== 'jungle' || (ev.runId && ev.runId !== jungleRunId)) return;
  if (ev.kind === 'pos') {
    jungleGame.setPartnerPosition(ev.x, ev.y, ev.z);
  } else if (ev.kind === 'trigger') {
    if (ev.triggerId === 'pirate-door') jungleGame.unlockPirateDoor(true);
    else jungleGame.activateTrigger(ev.triggerId, true);
    audio.playSfx('upgrade');
    if (ev.msg) showJungleToast(`👥 ${ev.msg}`, 2200);
  } else if (ev.kind === 'collect') {
    const got = jungleGame.markLootCollected(ev.lootId);
    if (got) {
      audio.playSfx('coin');
      showJungleToast(`👥 ${senderName} tok loot! (+${got.coins} 🪙)`, 1200);
    }
  } else if (ev.kind === 'finish') {
    finishJungleRun(ev.res || { reachedGoal: true, collectedCount: 0, chestsFound: 0, totalChests: 5, coinsEarned: 0 }, false);
  } else if (ev.kind === 'quit') {
    jungleCoopPartnerId = null;
    jungleGame.setPartner(false);
    if (jungleCoopBadgeEl) jungleCoopBadgeEl.hidden = true;
    showJungleToast(`${senderName} forlot jungelen – fullfør alene!`, 2400);
  }
}

if (jungleSetupCloseBtn) jungleSetupCloseBtn.addEventListener('click', closeJungleSetupModal);
if (jungleSetupModalEl) {
  jungleSetupModalEl.addEventListener('click', (e) => {
    if (e.target === jungleSetupModalEl) closeJungleSetupModal();
  });
}
if (jungleModeSoloBtn) {
  jungleModeSoloBtn.addEventListener('click', () => {
    jungleSetupState.mode = 'solo';
    jungleSetupState.oppId = null;
    renderJungleSetupUI();
  });
}
if (jungleModeCoopBtn) {
  jungleModeCoopBtn.addEventListener('click', () => {
    jungleSetupState.mode = 'coop';
    const players = Array.isArray(remotePlayersList) ? remotePlayersList : [];
    if (players.length > 0 && !jungleSetupState.oppId) {
      jungleSetupState.oppId = players[0].playerId;
      jungleSetupState.oppName = sanitizeDisplayName(players[0].displayName, 'Spiller');
    }
    renderJungleSetupUI();
  });
}
if (jungleStartBtn) {
  jungleStartBtn.addEventListener('click', () => {
    const seed = Date.now() ^ Math.floor(Math.random() * 0xffffff);
    const runId = `jng-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    if (jungleSetupState.mode === 'coop') {
      if (!jungleSetupState.oppId) return;
      broadcastJungleEvent({
        kind: 'invite',
        targetPlayerId: jungleSetupState.oppId,
        seed,
        runId,
        fromName: sanitizeDisplayName(state.player.displayName, 'Spiller'),
      });
      closeJungleSetupModal();
      setStatus(`📨 Sendte Jungel-invitasjon til ${jungleSetupState.oppName}!`);
      return;
    }
    startJungleRun({ seed, runId });
  });
}
if (jungleInviteDeclineBtn) {
  jungleInviteDeclineBtn.addEventListener('click', () => {
    const inv = pendingJungleInvite;
    jungleInviteOpen = false;
    pendingJungleInvite = null;
    if (jungleInviteModalEl) jungleInviteModalEl.hidden = true;
    if (inv) {
      broadcastJungleEvent({
        kind: 'decline',
        targetPlayerId: inv.fromPlayerId,
        runId: inv.runId,
        fromName: sanitizeDisplayName(state.player.displayName, 'Spiller'),
      });
    }
  });
}
if (jungleInviteAcceptBtn) {
  jungleInviteAcceptBtn.addEventListener('click', () => {
    const inv = pendingJungleInvite;
    jungleInviteOpen = false;
    pendingJungleInvite = null;
    if (jungleInviteModalEl) jungleInviteModalEl.hidden = true;
    if (!inv) return;
    broadcastJungleEvent({
      kind: 'accept',
      targetPlayerId: inv.fromPlayerId,
      seed: inv.seed,
      runId: inv.runId,
      fromName: sanitizeDisplayName(state.player.displayName, 'Spiller'),
    });
    startJungleRun({
      seed: inv.seed,
      coopPartnerId: inv.fromPlayerId,
      coopPartnerName: sanitizeDisplayName(inv.fromName, 'Spiller'),
      runId: inv.runId,
    });
  });
}
if (jungleJumpBtn) {
  jungleJumpBtn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    jungleGame.jump();
  });
}
if (jungleExitBtn) {
  jungleExitBtn.addEventListener('click', () => {
    jungleExitBtn.blur();
    closeJungleRun(true);
  });
}

// --- 💥 Bomberman 3D (kun ekte spillere eller alene – ingen boter!) ---
const bomberSetupModalEl = document.getElementById('bomber-setup-modal');
const bomberInvitePickerEl = document.getElementById('bomber-invite-picker');
const bomberInviteListEl = document.getElementById('bomber-invite-list');
const bomberSetupNoteEl = document.getElementById('bomber-setup-note');
const bomberSetupCloseBtn = document.getElementById('bomber-setup-close-btn');
const bomberStartBtn = document.getElementById('bomber-start-btn');

const bomberInviteModalEl = document.getElementById('bomber-invite-modal');
const bomberInviteTitleEl = document.getElementById('bomber-invite-title');
const bomberInviteTextEl = document.getElementById('bomber-invite-text');
const bomberInviteDeclineBtn = document.getElementById('bomber-invite-decline-btn');
const bomberInviteAcceptBtn = document.getElementById('bomber-invite-accept-btn');

const bomberOverlayEl = document.getElementById('bomber-overlay');
const bomberStageEl = document.getElementById('bomber-stage');
const bomberRoundPillEl = document.getElementById('bomber-round-pill');
const bomberAlivePillEl = document.getElementById('bomber-alive-pill');
const bomberBricksPillEl = document.getElementById('bomber-bricks-pill');
const bomberKillsPillEl = document.getElementById('bomber-kills-pill');
const bomberBombsValEl = document.getElementById('bomber-bombs-val');
const bomberRangeValEl = document.getElementById('bomber-range-val');
const bomberSpeedValEl = document.getElementById('bomber-speed-val');
const bomberShieldPillEl = document.getElementById('bomber-shield-pill');
const bomberShieldValEl = document.getElementById('bomber-shield-val');
const bomberExitBtn = document.getElementById('bomber-exit-btn');
const bomberDropBtn = document.getElementById('bomber-drop-btn');
const bomberToastEl = document.getElementById('bomber-toast');
const bomberPlayerListEl = document.getElementById('bomber-player-list');
const bomberChatLogEl = document.getElementById('bomber-chat-log');
const bomberChatFormEl = document.getElementById('bomber-chat-form');
const bomberChatInputEl = document.getElementById('bomber-chat-input');

function addBomberChatLine(sender, text, isSystem = false) {
  if (!bomberChatLogEl) return;
  const line = document.createElement('div');
  line.className = isSystem ? 'bomber-chat-msg is-system' : 'bomber-chat-msg';
  if (isSystem) {
    line.textContent = String(text || '');
  } else {
    const strong = document.createElement('strong');
    strong.textContent = `${sanitizeDisplayName(sender, 'Spiller')}: `;
    line.appendChild(strong);
    line.appendChild(document.createTextNode(String(text || '')));
  }
  bomberChatLogEl.appendChild(line);
  while (bomberChatLogEl.children.length > 40) {
    bomberChatLogEl.removeChild(bomberChatLogEl.firstChild);
  }
  bomberChatLogEl.scrollTop = bomberChatLogEl.scrollHeight;
}

let lastBomberPlayersKey = '';
function renderBomberPlayers(players = []) {
  if (!bomberPlayerListEl) return;
  const sig = players.map((p) => `${p.id}:${p.name}:${p.kills || 0}:${p.alive ? 1 : 0}:${p.isLocal ? 1 : 0}`).join('|');
  if (sig === lastBomberPlayersKey) return;
  lastBomberPlayersKey = sig;
  bomberPlayerListEl.innerHTML = '';
  for (const p of players) {
    const row = document.createElement('div');
    row.className = `bomber-player-row${p.isLocal ? ' is-local' : ''}${p.alive ? '' : ' is-dead'}`;
    const nameEl = document.createElement('span');
    nameEl.textContent = `${p.alive ? '' : '💀 '}${sanitizeDisplayName(p.name, 'Spiller')}`;
    const scoreEl = document.createElement('span');
    scoreEl.className = 'bomber-player-score';
    scoreEl.textContent = `${p.kills || 0} kill`;
    row.append(nameEl, scoreEl);
    bomberPlayerListEl.appendChild(row);
  }
}

let bomberSetupOpen = false;
let bomberInviteOpen = false;
let pendingBomberInvite = null;
let pendingBomberStart = null;
let bomberSelectedInvites = new Set();
let bomberMatchId = null;
let bomberToastTimer = null;

function showBomberToast(msg, ms = 2200) {
  if (!bomberToastEl) return;
  if (bomberToastTimer) clearTimeout(bomberToastTimer);
  bomberToastEl.textContent = msg;
  bomberToastEl.hidden = false;
  bomberToastTimer = setTimeout(() => {
    bomberToastEl.hidden = true;
  }, ms);
}

const bomberGame = createBombermanGame3D(bomberStageEl, {
  onMove: (x, z) => {
    if (activeRealm === 'bomber' && bomberMatchId) {
      broadcastBomberEvent({ kind: 'pos', matchId: bomberMatchId, actorId: sessionPlayerId, x, z });
    }
  },
  onBomb: ({ id, col, row, explodeAt }) => {
    audio.playSfx('click');
    if (activeRealm === 'bomber' && bomberMatchId) {
      broadcastBomberEvent({ kind: 'bomb', matchId: bomberMatchId, ownerId: sessionPlayerId, bombId: id, col, row, explodeAt });
    }
  },
  onExplode: () => {
    audio.playSfx('miss');
    haptic(20);
  },
  onPowerUp: () => {
    audio.playSfx('coin');
    haptic(12);
  },
  onKill: async (ev) => {
    audio.playSfx('upgrade');
    if (ev.isLocalKill) {
      haptic([35, 30, 50]);
      state.player.coins = (state.player.coins ?? 0) + 20;
      grantXp(15, true);
      const killBadges = recordBomberKill(ev.streak || 1, ev.killerKills || 1);
      recordLevelBadge(state.player.level ?? 1);
      render();
      await savePlayer(state.player);
      const streakMsg = ev.streak >= 3 ? ` 👑 STREAK x${ev.streak}!` : ev.streak === 2 ? ' 🔥 DOBBELKILL!' : '';
      const badgeMsg = killBadges.length ? ` 🎖️ Nytt merke: ${killBadges[0].name}!` : '';
      showBomberToast(`💥 KILL på ${ev.victimName}!${streakMsg} +20 🪙 & +15 XP!${badgeMsg}`, 2500);
    } else {
      showBomberToast(`💥 ${ev.killerName} slo ut ${ev.victimName}!`, 1600);
    }
  },
  onLocalDeath: async () => {
    const lost = Math.min(state.player.coins ?? 0, 1);
    state.player.coins = Math.max(0, (state.player.coins ?? 0) - lost);
    render();
    await savePlayer(state.player);
    if (bomberDropBtn) bomberDropBtn.textContent = '↻ VENT 5s';
    showBomberToast(
      lost > 0
        ? '😵 Du døde og mistet 1 🪙 gull! Vent 5 sek, trykk så Space for ny plass!'
        : '😵 Du døde! Vent 5 sek, trykk så Space for ny plass!',
      5200
    );
  },
  onRespawn: ({ x, z }) => {
    audio.playSfx('coin');
    if (bomberDropBtn) bomberDropBtn.textContent = '💥 BOMBE';
    if (activeRealm === 'bomber' && bomberMatchId) {
      broadcastBomberEvent({ kind: 'respawn', matchId: bomberMatchId, actorId: sessionPlayerId, x, z });
    }
  },
  onEliminated: (ev) => {
    if (!ev.isLocal) {
      showBomberToast(`💨 ${ev.victimName} er ute!`, 1400);
    }
  },
  onHud: (hud) => {
    const isSolo = hud.mode === 'solo';
    const roundTxt = `🏁 R${hud.round || 1}`;
    if (bomberRoundPillEl && bomberRoundPillEl.textContent !== roundTxt) {
      bomberRoundPillEl.textContent = roundTxt;
    }
    const aliveTxt = isSolo ? '🧍 Alene' : `👥 ${hud.aliveCount}/${hud.totalPlayers}`;
    if (bomberAlivePillEl && bomberAlivePillEl.textContent !== aliveTxt) {
      bomberAlivePillEl.textContent = aliveTxt;
    }
    const bricksTxt = `🧱 ${hud.bricksLeft}`;
    if (bomberBricksPillEl && bomberBricksPillEl.textContent !== bricksTxt) {
      bomberBricksPillEl.textContent = bricksTxt;
    }
    if (bomberKillsPillEl) {
      if (bomberKillsPillEl.hidden !== isSolo) bomberKillsPillEl.hidden = isSolo;
      const killsTxt = `💀 ${hud.kills} kills`;
      if (!isSolo && bomberKillsPillEl.textContent !== killsTxt) {
        bomberKillsPillEl.textContent = killsTxt;
      }
    }
    const bTxt = String(hud.maxBombs);
    if (bomberBombsValEl && bomberBombsValEl.textContent !== bTxt) bomberBombsValEl.textContent = bTxt;
    const rTxt = String(hud.range);
    if (bomberRangeValEl && bomberRangeValEl.textContent !== rTxt) bomberRangeValEl.textContent = rTxt;
    const sTxt = String(hud.speed);
    if (bomberSpeedValEl && bomberSpeedValEl.textContent !== sTxt) bomberSpeedValEl.textContent = sTxt;
    if (bomberShieldPillEl && bomberShieldValEl) {
      const sh = Number(hud.shieldSec) || 0;
      const hideSh = sh <= 0;
      if (bomberShieldPillEl.hidden !== hideSh) bomberShieldPillEl.hidden = hideSh;
      if (!hideSh) {
        const shTxt = `${Math.ceil(sh)}s`;
        if (bomberShieldValEl.textContent !== shTxt) bomberShieldValEl.textContent = shTxt;
      }
    }
    if (bomberDropBtn && hud.waitingRespawn) {
      const w = Number(hud.respawnWaitSec) || 0;
      const dTxt = w > 0 ? `↻ VENT ${Math.ceil(w)}s` : '↻ START PÅ NYTT';
      if (bomberDropBtn.textContent !== dTxt) bomberDropBtn.textContent = dTxt;
    }
    const curBroken = Number(hud.bricksBrokenMatch) || 0;
    if (curBroken > lastSyncedBricksBroken) {
      const delta = curBroken - lastSyncedBricksBroken;
      lastSyncedBricksBroken = curBroken;
      recordBomberProgress({ bricksAdded: delta, round: hud.round || 1 });
    } else if ((hud.round || 1) > getViralStats().bestRound) {
      recordBomberProgress({ bricksAdded: 0, round: hud.round || 1 });
    }
    if (Array.isArray(hud.players)) renderBomberPlayers(hud.players);
  },
  onRoundClear: ({ clearedRound, nextRound }) => {
    launchConfetti();
    audio.playSfx('upgrade');
    showBomberToast(`🏆 Runde ${clearedRound} klar! Runde ${nextRound} starter med nye blokker!`, 2600);
  },
  onMatchEnd: async (res) => {
    setTimeout(async () => {
      if (activeRealm !== 'bomber') return;
      if (res.mode === 'solo') {
        const soloXp = 5;
        grantXp(soloXp, true);
        render();
        await savePlayer(state.player);
        closeBomberMatch(false);
        openQuestNotice({
          icon: res.round > 1 ? '🏆' : '💥',
          title: res.round > 1 ? `Du nådde runde ${res.round}!` : 'Sprengt av egen bombe!',
          text: `Du sprengte ${res.bricksCleared} røde blokker totalt (${res.bricksLeft} igjen i runde ${res.round}). Prøv igjen!`,
          reward: `+${soloXp} XP for forsøket!`,
          isComplete: res.round > 1,
        });
        return;
      }

      const winBonus = res.won ? (res.totalPlayers >= 5 ? 75 : 45) : 0;
      const winXp = res.won ? 40 : 10;
      if (winBonus > 0) state.player.coins = (state.player.coins ?? 0) + winBonus;
      grantXp(winXp, true);
      render();
      await savePlayer(state.player);
      closeBomberMatch(false);
      if (res.won) {
        launchConfetti();
        audio.playSfx('upgrade');
      }
      openQuestNotice({
        icon: res.won ? '🏆' : '💥',
        title: res.won ? 'DU VANT BOMBERMAN!' : `Vinner: ${res.winnerName}`,
        text: `Du fikk ${res.kills} kill(s) mot ${res.totalPlayers - 1} motstandere (+${res.kills * 20} 🪙 fra kills)!`,
        reward: winBonus > 0 ? `Seiersbonus: +${winBonus} mynter & +${winXp} XP!` : `+${winXp} XP for kampen!`,
        isComplete: Boolean(res.won),
      });
    }, 1150);
  },
});

// Sist trykkede tast vinner (LIFO) så du kan holde ned og trykke opp for å snu med en gang!
let bomberHorizStack = [];
let bomberVertStack = [];

function clearBomberMoveStacks() {
  bomberHorizStack = [];
  bomberVertStack = [];
}

function pushBomberKey(code) {
  if (code === 'ArrowLeft' || code === 'KeyA') {
    bomberHorizStack = bomberHorizStack.filter((d) => d !== 'L');
    bomberHorizStack.push('L');
  } else if (code === 'ArrowRight' || code === 'KeyD') {
    bomberHorizStack = bomberHorizStack.filter((d) => d !== 'R');
    bomberHorizStack.push('R');
  } else if (code === 'ArrowUp' || code === 'KeyW') {
    bomberVertStack = bomberVertStack.filter((d) => d !== 'U');
    bomberVertStack.push('U');
  } else if (code === 'ArrowDown' || code === 'KeyS') {
    bomberVertStack = bomberVertStack.filter((d) => d !== 'D');
    bomberVertStack.push('D');
  }
}

function releaseBomberKey(code) {
  if ((code === 'ArrowLeft' || code === 'KeyA') && !pressedKeys.has('ArrowLeft') && !pressedKeys.has('KeyA')) {
    bomberHorizStack = bomberHorizStack.filter((d) => d !== 'L');
  } else if ((code === 'ArrowRight' || code === 'KeyD') && !pressedKeys.has('ArrowRight') && !pressedKeys.has('KeyD')) {
    bomberHorizStack = bomberHorizStack.filter((d) => d !== 'R');
  } else if ((code === 'ArrowUp' || code === 'KeyW') && !pressedKeys.has('ArrowUp') && !pressedKeys.has('KeyW')) {
    bomberVertStack = bomberVertStack.filter((d) => d !== 'U');
  } else if ((code === 'ArrowDown' || code === 'KeyS') && !pressedKeys.has('ArrowDown') && !pressedKeys.has('KeyS')) {
    bomberVertStack = bomberVertStack.filter((d) => d !== 'D');
  }
}

function syncBomberMove() {
  const h = bomberHorizStack[bomberHorizStack.length - 1];
  const v = bomberVertStack[bomberVertStack.length - 1];
  const dx = h === 'L' ? -1 : h === 'R' ? 1 : 0;
  const dz = v === 'U' ? -1 : v === 'D' ? 1 : 0;
  bomberGame.setMovement(dx, dz);
}

function renderBomberSetupUI() {
  const players = Array.isArray(remotePlayersList) ? remotePlayersList : [];
  if (bomberInvitePickerEl) bomberInvitePickerEl.hidden = false;
  if (bomberInviteListEl) {
    bomberInviteListEl.innerHTML = '';
    if (players.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'cannon-bot-limit-note';
      empty.style.margin = '4px 0';
      empty.textContent = 'Ingen andre spillere online akkurat nå — spill alene og spreng alle de røde blokkene!';
      bomberInviteListEl.appendChild(empty);
    } else {
      for (const p of players) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'choice-btn';
        const nm = sanitizeDisplayName(p.displayName, 'Spiller');
        b.classList.toggle('is-active', bomberSelectedInvites.has(p.playerId));
        b.textContent = `🟢 ${nm}`;
        b.addEventListener('click', () => {
          if (bomberSelectedInvites.has(p.playerId)) bomberSelectedInvites.delete(p.playerId);
          else if (bomberSelectedInvites.size < 7) bomberSelectedInvites.add(p.playerId);
          renderBomberSetupUI();
        });
        bomberInviteListEl.appendChild(b);
      }
    }
  }
  const invitedCount = Array.from(bomberSelectedInvites).filter((id) => players.some((p) => p.playerId === id)).length;
  const totalCount = 1 + invitedCount;
  if (bomberStartBtn) {
    bomberStartBtn.textContent = totalCount === 1
      ? '💥 Spill alene!'
      : `💥 Start multiplayer (${totalCount} spillere)!`;
  }
  if (bomberSetupNoteEl) {
    bomberSetupNoteEl.hidden = false;
    if (totalCount === 1) {
      bomberSetupNoteEl.textContent = 'Alene-modus · Spreng alle de røde blokkene for å starte neste runde! (-1 🪙 ved død)';
    } else {
      const winReward = totalCount >= 5 ? 75 : 45;
      bomberSetupNoteEl.textContent =
        `${totalCount} ekte spillere · +20 🪙/kill · Seiersbonus: +${winReward} 🪙 & +40 XP! (Ingen boter)`;
    }
  }
}

function openBomberSetupModal({ invitedIds = [], roomCode = '' } = {}) {
  if (playersModalOpen) closePlayersModal();
  if (friendsModalOpen) closeFriendsModal();
  if (menuOpen) closeMenuModal();
  if (chatOpen) closeChat();
  fishing.cancel();
  bomberSelectedInvites = new Set(invitedIds);
  bomberRoomCode = roomCode || generateRoomCode();
  bomberRoomMembers.clear();
  bomberRoomMembers.set(sessionPlayerId, {
    id: sessionPlayerId,
    name: sanitizeDisplayName(state.player.displayName, 'Deg'),
    appearance: state.player.appearance || {},
    equipped: getEquipped(),
    isHost: !roomCode,
  });
  renderBomberSetupUI();
  renderBomberLobbyMembers();
  bomberSetupOpen = true;
  if (bomberSetupModalEl) {
    bomberSetupModalEl.hidden = false;
    focusFirstInModal(bomberSetupModalEl, bomberStartBtn);
  }
  const roomCodeEl = document.getElementById('bomber-setup-room-code');
  if (roomCodeEl) roomCodeEl.textContent = bomberRoomCode;
  announceBomberLobbyJoin();
  audio.playSfx('click');
}

function closeBomberSetupModal() {
  if (bomberSetupOpen && bomberRoomCode && activeRealm !== 'bomber') {
    broadcastBomberEvent({
      kind: 'lobby_leave',
      roomCode: bomberRoomCode,
      actorId: sessionPlayerId,
    });
  }
  bomberSetupOpen = false;
  if (bomberLobbyRetryTimers.length) {
    bomberLobbyRetryTimers.forEach((t) => clearTimeout(t));
    bomberLobbyRetryTimers = [];
  }
  if (bomberSetupModalEl) bomberSetupModalEl.hidden = true;
}

function buildBomberSlots(humanPlayers = []) {
  return humanPlayers.slice(0, 8).map((hp, idx) => ({
    id: hp.id,
    name: hp.name,
    slotIdx: idx,
    isLocal: hp.id === sessionPlayerId,
    isRemote: hp.id !== sessionPlayerId,
    appearance: hp.appearance || {},
    equipped: hp.equipped || {},
  }));
}

function startBomberMatch({ seed = Date.now(), matchId = null, slotConfigs = [] } = {}) {
  closeBomberSetupModal();
  bomberMatchId = matchId || `bmb-${seed}`;
  lastSyncedBricksBroken = 0;
  activeRealm = 'bomber';
  roundActive = true;
  pressedKeys.clear();
  clearBomberMoveStacks();
  updateMovement();

  const gameShellEl = document.querySelector('.game-shell');
  if (gameShellEl) gameShellEl.classList.add('in-bomber');
  if (bomberOverlayEl) bomberOverlayEl.hidden = false;
  if (bomberDropBtn) bomberDropBtn.textContent = '💥 BOMBE';
  if (bomberChatLogEl) bomberChatLogEl.innerHTML = '';
  lastBomberPlayersKey = '';
  addBomberChatLine('', 'Trykk Enter for å chatte!', true);
  bomberGame.start({ seed, slotConfigs });
  const isSolo = slotConfigs.length <= 1;
  showBomberToast(
    isSolo
      ? '💥 Spreng alle de røde blokkene for å starte neste runde!'
      : '💥 Multiplayer! Bomb murstein for power-ups · +20 🪙 per kill!',
    3200
  );
  audio.playSfx('click');
}

function closeBomberMatch(notify = true) {
  if (notify && bomberMatchId) {
    broadcastBomberEvent({ kind: 'quit', matchId: bomberMatchId, actorId: sessionPlayerId });
  }
  bomberGame.stop();
  bomberMatchId = null;
  const gameShellEl = document.querySelector('.game-shell');
  if (gameShellEl) gameShellEl.classList.remove('in-bomber');
  if (bomberOverlayEl) bomberOverlayEl.hidden = true;
  if (activeRealm === 'bomber') activeRealm = null;
  world.syncRemotePlayers(remotePlayersList, getMyPlotHostId());
  updatePlotPresenceBanner();
  roundActive = false;
  lastZoneText = '';
  setStatus('Tilbake i byen!');
}

function handleBomberNetworkEvent(ev) {
  if (!ev || !ev.kind) return;
  const senderName = sanitizeDisplayName(ev.fromName, 'Spiller');
  // Ekte synkronisert ?room=-venterom & late-join handshake!
  if (ev.kind === 'lobby_join' && ev.roomCode && ev.roomCode === bomberRoomCode && ev.member && ev.member.id) {
    if (ev.member.id === sessionPlayerId) return;
    if (activeRealm === 'bomber' && bomberMatchId === `room-${ev.roomCode}`) {
      const slotIdx = bomberRoomMembers.size % 8;
      const newCfg = {
        id: ev.member.id,
        name: sanitizeDisplayName(ev.member.name, 'Spiller'),
        slotIdx,
        isLocal: false,
        isRemote: true,
        appearance: ev.member.appearance || {},
        equipped: ev.member.equipped || {},
      };
      bomberRoomMembers.set(newCfg.id, newCfg);
      bomberGame.addOrSyncRemoteActor(newCfg);
      showBomberToast(`👥 ${newCfg.name} hoppet rett inn i rom ${ev.roomCode}!`, 2200);
      broadcastBomberEvent({
        kind: 'lobby_state',
        roomCode: ev.roomCode,
        inMatch: true,
        matchId: bomberMatchId,
        seed: bomberGame.getCurrentSeed ? bomberGame.getCurrentSeed() : Date.now(),
        members: Array.from(bomberRoomMembers.values()),
      });
      return;
    }
    if (bomberSetupOpen) {
      bomberRoomMembers.set(ev.member.id, {
        ...ev.member,
        name: sanitizeDisplayName(ev.member.name, 'Spiller'),
      });
      renderBomberLobbyMembers();
      broadcastBomberEvent({
        kind: 'lobby_state',
        roomCode: ev.roomCode,
        inMatch: false,
        members: Array.from(bomberRoomMembers.values()),
      });
    }
    return;
  }
  if (ev.kind === 'lobby_state' && ev.roomCode && ev.roomCode === bomberRoomCode) {
    if (Array.isArray(ev.members)) {
      ev.members.forEach((m) => {
        if (m && m.id) bomberRoomMembers.set(m.id, { ...m, name: sanitizeDisplayName(m.name, 'Spiller') });
      });
      renderBomberLobbyMembers();
    }
    if (bomberSetupOpen && ev.inMatch && ev.matchId && activeRealm !== 'bomber') {
      const slotConfigs = buildBomberSlots(Array.from(bomberRoomMembers.values()));
      startBomberMatch({ seed: ev.seed || Date.now(), matchId: ev.matchId, slotConfigs });
      showBomberToast(`⚡ Hoppet rett inn i live kamp i rom ${ev.roomCode}!`, 2400);
    }
    return;
  }
  if (ev.kind === 'lobby_leave' && ev.roomCode && ev.roomCode === bomberRoomCode && ev.actorId) {
    bomberRoomMembers.delete(ev.actorId);
    renderBomberLobbyMembers();
    return;
  }
  if (ev.kind === 'lobby_start' && ev.roomCode && ev.roomCode === bomberRoomCode && bomberSetupOpen) {
    const slotConfigs = Array.isArray(ev.slotConfigs)
      ? ev.slotConfigs.map((s) => ({ ...s, isLocal: s.id === sessionPlayerId, isRemote: s.id !== sessionPlayerId }))
      : buildBomberSlots(Array.from(bomberRoomMembers.values()));
    startBomberMatch({ seed: ev.seed || Date.now(), matchId: ev.matchId || `room-${ev.roomCode}`, slotConfigs });
    return;
  }
  if (ev.kind === 'invite') {
    if (activeRealm) return;
    pendingBomberInvite = ev;
    pendingBomberStart = null;
    if (bomberInviteTitleEl) bomberInviteTitleEl.textContent = `💥 ${senderName} inviterer til Bomberman 2D!`;
    if (bomberInviteTextEl) {
      bomberInviteTextEl.textContent = `Bli med i en ${ev.totalCount}-spillers Bomberman 2D-kamp (kun ekte spillere)! +20 🪙 per kill!`;
    }
    bomberInviteOpen = true;
    if (bomberInviteModalEl) {
      bomberInviteModalEl.hidden = false;
      focusFirstInModal(bomberInviteModalEl, bomberInviteAcceptBtn);
    }
    audio.playSfx('coin');
    return;
  }
  if (ev.kind === 'start') {
    if (bomberInviteOpen && pendingBomberInvite && ev.matchId === pendingBomberInvite.matchId) {
      pendingBomberStart = ev;
      return;
    }
    return;
  }
  if (ev.kind === 'accept' && bomberMatchId === ev.matchId) {
    showBomberToast(`👥 ${senderName} ble med!`, 1800);
    return;
  }
  if (activeRealm !== 'bomber' || (ev.matchId && ev.matchId !== bomberMatchId)) return;
  if (ev.kind === 'pos') {
    bomberGame.setRemoteActorPos(ev.actorId, ev.x, ev.z);
  } else if (ev.kind === 'bomb') {
    bomberGame.dropRemoteBomb(ev.ownerId, ev.col, ev.row, ev.bombId, ev.explodeAt);
  } else if (ev.kind === 'quit') {
    bomberGame.removeActor(ev.actorId);
    showBomberToast(`👋 ${senderName} forlot kampen!`, 1600);
  } else if (ev.kind === 'respawn') {
    bomberGame.respawnRemote(ev.actorId, ev.x, ev.z);
  } else if (ev.kind === 'chat' && ev.text) {
    const safeText = censorText(String(ev.text).slice(0, 100)).text;
    addBomberChatLine(senderName, safeText, false);
  } else if (ev.kind === 'emote' && ev.text) {
    bomberGame.showEmote(ev.actorId, String(ev.text).slice(0, 6));
  }
}

let bomberRoomCode = '';
const bomberRoomMembers = new Map();
let bomberLobbyRetryTimers = [];
let lastSyncedBricksBroken = 0;

function renderBomberLobbyMembers() {
  const el = document.getElementById('bomber-lobby-members');
  if (!el) return;
  const list = Array.from(bomberRoomMembers.values());
  el.hidden = list.length === 0 || !bomberRoomCode;
  el.innerHTML = '';
  const title = document.createElement('span');
  title.textContent = `I rom ${bomberRoomCode} (${list.length}/8):`;
  el.appendChild(title);
  list.forEach((m, idx) => {
    const chip = document.createElement('span');
    chip.className = 'bomber-lobby-chip';
    chip.textContent = `${idx === 0 || m.isHost ? '👑 ' : '🟢 '}${sanitizeDisplayName(m.name, 'Spiller')}${m.id === sessionPlayerId ? ' (deg)' : ''}`;
    el.appendChild(chip);
  });
  if (bomberStartBtn && bomberSetupOpen) {
    const total = Math.max(list.length, 1 + bomberSelectedInvites.size);
    bomberStartBtn.textContent = total <= 1 ? '💥 Spill alene!' : `💥 Start kamp (${total} spillere)!`;
  }
}

function announceBomberLobbyJoin() {
  if (!bomberRoomCode) return;
  const sendJoin = () => {
    if (!bomberSetupOpen || !bomberRoomCode) return;
    broadcastBomberEvent({
      kind: 'lobby_join',
      roomCode: bomberRoomCode,
      member: {
        id: sessionPlayerId,
        name: sanitizeDisplayName(state.player.displayName, 'Spiller'),
        appearance: state.player.appearance || {},
        equipped: getEquipped(),
        joinedAt: Date.now(),
      },
    });
  };
  sendJoin();
  bomberLobbyRetryTimers.forEach((t) => clearTimeout(t));
  bomberLobbyRetryTimers = [
    setTimeout(sendJoin, 900),
    setTimeout(sendJoin, 2400),
  ];
}
let viralModalOpen = false;
let activeViralTab = 'daily';
let activeViralCat = 'kills';

function sendBomberEmote(text) {
  if (activeRealm !== 'bomber' || !text) return;
  bomberGame.showEmote(sessionPlayerId, text);
  audio.playSfx('click');
  if (bomberMatchId) {
    broadcastBomberEvent({
      kind: 'emote',
      matchId: bomberMatchId,
      actorId: sessionPlayerId,
      text,
    });
  }
}

document.querySelectorAll('.bomber-emote-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    btn.blur();
    sendBomberEmote(btn.dataset.emote || '😂');
  });
});

const bomberSetupCopyRoomBtn = document.getElementById('bomber-copy-room-btn');
const bomberShareRoomBtn = document.getElementById('bomber-share-room-btn');
const bomberShareCardBtn = document.getElementById('bomber-share-card-btn');

async function handleShareBomberRoom() {
  const code = bomberRoomCode || (bomberMatchId && bomberMatchId.startsWith('room-') ? bomberMatchId.slice(5) : generateRoomCode());
  bomberRoomCode = code;
  const refCode = getOrCreateRefCode(sessionPlayerId);
  const url = buildBomberRoomUrl(code, refCode);
  const res = await shareOrCopyUrl({
    title: 'Bomberman 2D på LootBuds!',
    text: `Bli med meg i Bomberman 2D (romkode ${code}) – helt gratis i nettleseren!`,
    url,
  });
  const msg = res.method === 'share'
    ? `📲 Delte romlenke ${code}!`
    : `📋 Kopierte romlenke (${code})! Lim inn i Snap/Discord/chat!`;
  if (activeRealm === 'bomber') showBomberToast(msg, 2400);
  else setStatus(msg);
  if (res.badge) showBomberToast(`🎖️ Nytt merke: ${res.badge.name}!`, 2400);
}

async function handleShareBomberCard() {
  const st = bomberGame.getMatchStats ? bomberGame.getMatchStats() : { kills: 0, round: 1, bricksBroken: 0 };
  const vs = getViralStats();
  const bestKills = Math.max(st.kills || 0, vs.totalKills || 0);
  const res = await shareResultCard({
    title: 'BOMBERMAN 2D',
    playerName: sanitizeDisplayName(state.player.displayName, 'Spiller'),
    statBig: bestKills > 0 ? `${bestKills} KILLS` : `RUNDE ${Math.max(st.round || 1, vs.bestRound || 1)}`,
    subtitle: `${Math.max(st.bricksBroken || 0, vs.totalBricks || 0)} røde murstein sprengt · Spill gratis!`,
    footerUrl: 'lootbuds.com/bomberman',
  });
  const msg = res.method === 'share-image' ? '📸 Delte rekordbilde!' : '📸 Lastet ned rekordbilde (PNG)!';
  if (activeRealm === 'bomber') showBomberToast(msg, 2200);
  else setStatus(msg);
}

if (bomberSetupCopyRoomBtn) bomberSetupCopyRoomBtn.addEventListener('click', handleShareBomberRoom);
if (bomberShareRoomBtn) bomberShareRoomBtn.addEventListener('click', handleShareBomberRoom);
if (bomberShareCardBtn) bomberShareCardBtn.addEventListener('click', handleShareBomberCard);

// Daglig bonus, Topp 10 & Merker modal
const viralBtn = document.getElementById('viral-btn');
const viralBadgeEl = document.getElementById('viral-badge');
const viralModalEl = document.getElementById('viral-modal');
const viralCloseBtn = document.getElementById('viral-close-btn');
const dailyStreakGridEl = document.getElementById('daily-streak-grid');
const dailyClaimBtn = document.getElementById('daily-claim-btn');
const viralRefUrlTextEl = document.getElementById('viral-ref-url-text');
const viralRefShareBtn = document.getElementById('viral-ref-share-btn');
const viralLeaderboardListEl = document.getElementById('viral-leaderboard-list');
const viralShareCardBtn = document.getElementById('viral-share-card-btn');
const viralBadgesGridEl = document.getElementById('viral-badges-grid');

function refreshViralBadge() {
  if (!viralBadgeEl) return;
  const ds = getDailyState();
  viralBadgeEl.hidden = ds.claimedToday;
}

function renderViralDaily() {
  const ds = getDailyState();
  if (dailyStreakGridEl) {
    dailyStreakGridEl.innerHTML = '';
    ds.rewards.forEach((coins, idx) => {
      const dayNum = idx + 1;
      const card = document.createElement('div');
      const claimed = ds.claimedToday ? dayNum <= ds.streak : dayNum < ds.activeDay;
      const isToday = !ds.claimedToday && dayNum === ds.activeDay;
      card.className = `daily-day-card${claimed ? ' is-claimed' : ''}${isToday ? ' is-today' : ''}`;
      card.innerHTML = `<span>Dag ${dayNum}</span><span style="font-size:16px;">${claimed ? '✅' : '🪙'}</span><strong>+${coins}</strong>`;
      dailyStreakGridEl.appendChild(card);
    });
  }
  if (dailyClaimBtn) {
    dailyClaimBtn.disabled = ds.claimedToday;
    dailyClaimBtn.textContent = ds.claimedToday
      ? `✅ Hentet! Streak: ${ds.streak} dag${ds.streak === 1 ? '' : 'er'}`
      : `🎁 Hent dag ${ds.activeDay} bonus (+${ds.rewardCoins} 🪙)!`;
  }
  if (viralRefUrlTextEl) {
    viralRefUrlTextEl.textContent = buildReferralUrl(getOrCreateRefCode(sessionPlayerId));
  }
}

function renderViralLeaderboard() {
  if (!viralLeaderboardListEl) return;
  const rows = getLeaderboard(
    activeViralCat,
    {
      id: sessionPlayerId,
      name: sanitizeDisplayName(state.player.displayName, 'Deg'),
      level: state.player.level ?? 1,
      coins: state.player.coins ?? 0,
    },
    remotePlayersList
  );
  viralLeaderboardListEl.innerHTML = '';
  const unitMap = { kills: 'kill', bricks: 'stein', level: 'lvl', coins: '🪙' };
  const medals = ['🥇', '🥈', '🥉'];
  rows.forEach((r, idx) => {
    const el = document.createElement('div');
    el.className = `viral-lb-row${r.isMe ? ' is-me' : ''}`;
    const val = r[activeViralCat] ?? 0;
    const rankLabel = medals[idx] || `${idx + 1}.`;
    const leftSpan = document.createElement('span');
    leftSpan.textContent = `${rankLabel} ${sanitizeDisplayName(r.name, 'Spiller')}${r.isMe ? ' (deg)' : ''}`;
    const rightSpan = document.createElement('span');
    rightSpan.textContent = `${val} ${unitMap[activeViralCat] || ''}`;
    el.append(leftSpan, rightSpan);
    viralLeaderboardListEl.appendChild(el);
  });
}

function renderViralBadges() {
  if (!viralBadgesGridEl) return;
  const owned = new Set(getViralStats().badges || []);
  viralBadgesGridEl.innerHTML = '';
  ACHIEVEMENTS.forEach((b) => {
    const card = document.createElement('div');
    card.className = `viral-badge-card${owned.has(b.id) ? ' is-unlocked' : ''}`;
    card.innerHTML = `<span class="viral-badge-icon">${b.icon}</span><strong>${b.name}</strong><span>${b.desc}</span>`;
    viralBadgesGridEl.appendChild(card);
  });
}

function switchViralTab(tab) {
  activeViralTab = tab;
  document.querySelectorAll('.viral-tab').forEach((b) => {
    b.classList.toggle('is-active', b.dataset.viralTab === tab);
  });
  const pDaily = document.getElementById('viral-pane-daily');
  const pBoard = document.getElementById('viral-pane-board');
  const pBadges = document.getElementById('viral-pane-badges');
  if (pDaily) pDaily.hidden = tab !== 'daily';
  if (pBoard) pBoard.hidden = tab !== 'board';
  if (pBadges) pBadges.hidden = tab !== 'badges';
  if (tab === 'daily') renderViralDaily();
  else if (tab === 'board') renderViralLeaderboard();
  else renderViralBadges();
}

function openViralModal(tab = 'daily') {
  viralModalOpen = true;
  if (viralModalEl) viralModalEl.hidden = false;
  switchViralTab(tab);
  audio.playSfx('click');
}

function closeViralModal() {
  viralModalOpen = false;
  if (viralModalEl) viralModalEl.hidden = true;
}

if (viralBtn) viralBtn.addEventListener('click', () => openViralModal('daily'));
if (viralCloseBtn) viralCloseBtn.addEventListener('click', closeViralModal);
if (viralModalEl) {
  viralModalEl.addEventListener('click', (e) => {
    if (e.target === viralModalEl) closeViralModal();
  });
}
document.querySelectorAll('.viral-tab').forEach((btn) => {
  btn.addEventListener('click', () => switchViralTab(btn.dataset.viralTab || 'daily'));
});
document.querySelectorAll('.viral-cat-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    activeViralCat = btn.dataset.viralCat || 'kills';
    document.querySelectorAll('.viral-cat-btn').forEach((b) => b.classList.toggle('is-active', b === btn));
    renderViralLeaderboard();
  });
});
if (dailyClaimBtn) {
  dailyClaimBtn.addEventListener('click', async () => {
    const res = claimDailyReward();
    if (!res.ok) return;
    state.player.coins = (state.player.coins ?? 0) + res.coins;
    render();
    await savePlayer(state.player);
    launchConfetti();
    audio.playSfx('upgrade');
    refreshViralBadge();
    renderViralDaily();
    setStatus(`🎁 Dag ${res.streak}-bonus hentet: +${res.coins} 🪙!`);
  });
}
if (viralRefShareBtn) {
  viralRefShareBtn.addEventListener('click', async () => {
    const url = buildReferralUrl(getOrCreateRefCode(sessionPlayerId));
    const res = await shareOrCopyUrl({
      title: 'Bli med i LootBuds!',
      text: 'Spill Bomberman 2D, Escape Room 3D og bygg egen tomt gratis med meg! Du får +50 🪙 velkomstbonus!',
      url,
    });
    setStatus(res.method === 'share' ? '📲 Delte vervelenke!' : '📋 Kopierte vervelenke! Lim den inn til vennene dine!');
    renderViralBadges();
  });
}
if (viralShareCardBtn) viralShareCardBtn.addEventListener('click', handleShareBomberCard);
const townChickensBtn = document.getElementById('town-chickens-btn');
const townShowcaseBtn = document.getElementById('town-showcase-btn');
if (townChickensBtn) {
  townChickensBtn.addEventListener('click', () => {
    closeViralModal();
    if (activeRealm) return;
    world.startChickenQuest();
    audio.playSfx('coin');
    setStatus('🐔 3 høner rømte på torget! Løp bort til dem for +45 🪙 & +30 XP!');
  });
}
if (townShowcaseBtn) {
  townShowcaseBtn.addEventListener('click', () => {
    closeViralModal();
    sendPlotInviteTo(null, 'alle');
  });
}

// Levende By: luftballongen slipper fallskjermkister på torget automatisk!
let townEventTimer = null;
function startTownLiveEvents() {
  if (townEventTimer) return;
  setTimeout(() => {
    if (!activeRealm) {
      world.triggerSkyDrop(3);
      setStatus('🎈 Luftballongen slipper fallskjermkister på torget!');
    }
  }, 12000);
  townEventTimer = setInterval(() => {
    if (!activeRealm) {
      world.triggerSkyDrop(3);
      setStatus('🎈 Skatteregn! Luftballongen slipper nye gaver på torget!');
    }
  }, 105000);
}
function refreshLeaderCrown() {
  const lb = getLeaderboard(
    'kills',
    { id: sessionPlayerId, name: state.player.displayName, level: state.player.level ?? 1, coins: state.player.coins ?? 0 },
    remotePlayersList
  );
  const myKills = getViralStats().totalKills || 0;
  world.setCrownVisible(Boolean(lb[0]?.isMe && (myKills > 0 || (state.player.level ?? 1) >= 5)));
}

if (bomberSetupCloseBtn) bomberSetupCloseBtn.addEventListener('click', closeBomberSetupModal);
if (bomberSetupModalEl) {
  bomberSetupModalEl.addEventListener('click', (e) => {
    if (e.target === bomberSetupModalEl) closeBomberSetupModal();
  });
}
if (bomberStartBtn) {
  bomberStartBtn.addEventListener('click', () => {
    const seed = bomberRoomCode
      ? Array.from(bomberRoomCode).reduce((acc, ch) => ((acc * 31) + ch.charCodeAt(0)) >>> 0, 1337)
      : (Date.now() ^ Math.floor(Math.random() * 0xffffff));
    const matchId = bomberRoomCode
      ? `room-${bomberRoomCode}`
      : `bmb-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const invitedList = Array.from(bomberSelectedInvites)
      .map((id) => (Array.isArray(remotePlayersList) ? remotePlayersList.find((p) => p.playerId === id) : null))
      .filter(Boolean);

    const lobbyList = Array.from(bomberRoomMembers.values()).filter((m) => m.id !== sessionPlayerId);
    const mergedMap = new Map();
    mergedMap.set(sessionPlayerId, {
      id: sessionPlayerId,
      name: sanitizeDisplayName(state.player.displayName, 'Deg'),
      appearance: state.player.appearance,
      equipped: getEquipped(),
    });
    for (const m of lobbyList) mergedMap.set(m.id, m);
    for (const p of invitedList) {
      mergedMap.set(p.playerId, {
        id: p.playerId,
        name: sanitizeDisplayName(p.displayName, 'Spiller'),
        appearance: p.appearance || {},
        equipped: p.equipped || {},
      });
    }
    const humans = Array.from(mergedMap.values());
    const slotConfigs = buildBomberSlots(humans);
    const totalCount = slotConfigs.length;

    if (bomberRoomCode) {
      broadcastBomberEvent({
        kind: 'lobby_start',
        roomCode: bomberRoomCode,
        matchId,
        seed,
        slotConfigs,
      });
    }

    for (const p of invitedList) {
      broadcastBomberEvent({
        kind: 'invite',
        targetPlayerId: p.playerId,
        matchId,
        seed,
        totalCount,
        fromName: sanitizeDisplayName(state.player.displayName, 'Spiller'),
      });
      broadcastBomberEvent({
        kind: 'start',
        targetPlayerId: p.playerId,
        matchId,
        seed,
        slotConfigs,
      });
    }
    startBomberMatch({ seed, matchId, slotConfigs });
  });
}
if (bomberInviteDeclineBtn) {
  bomberInviteDeclineBtn.addEventListener('click', () => {
    bomberInviteOpen = false;
    pendingBomberInvite = null;
    pendingBomberStart = null;
    if (bomberInviteModalEl) bomberInviteModalEl.hidden = true;
  });
}
if (bomberInviteAcceptBtn) {
  bomberInviteAcceptBtn.addEventListener('click', () => {
    const inv = pendingBomberInvite;
    const st = pendingBomberStart;
    bomberInviteOpen = false;
    pendingBomberInvite = null;
    pendingBomberStart = null;
    if (bomberInviteModalEl) bomberInviteModalEl.hidden = true;
    if (!inv) return;
    broadcastBomberEvent({
      kind: 'accept',
      targetPlayerId: inv.fromPlayerId,
      matchId: inv.matchId,
      fromName: sanitizeDisplayName(state.player.displayName, 'Spiller'),
    });
    const remoteSlots = st && Array.isArray(st.slotConfigs)
      ? st.slotConfigs.map((s) => ({
          ...s,
          isLocal: s.id === sessionPlayerId,
          isRemote: s.id !== sessionPlayerId,
        }))
      : buildBomberSlots([
          { id: inv.fromPlayerId, name: sanitizeDisplayName(inv.fromName, 'Vert') },
          { id: sessionPlayerId, name: sanitizeDisplayName(state.player.displayName, 'Deg'), appearance: state.player.appearance, equipped: getEquipped() },
        ]);
    startBomberMatch({
      seed: st?.seed || inv.seed,
      matchId: inv.matchId,
      slotConfigs: remoteSlots,
    });
  });
}
if (bomberDropBtn) {
  bomberDropBtn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (bomberGame.isWaitingRespawn()) {
      if (bomberGame.getRespawnWaitSec() > 0) {
        showBomberToast(`⏳ Vent ${Math.ceil(bomberGame.getRespawnWaitSec())} sek før du kan starte på nytt!`, 1000);
      } else {
        bomberGame.respawnLocal();
        bomberDropBtn.textContent = '💥 BOMBE';
        haptic(20);
        showBomberToast('↻ Startet på ny plass! Pass deg for bombene!', 1800);
      }
    } else {
      bomberGame.setSpaceHeld(true);
      bomberGame.dropLocalBomb();
      haptic(14);
    }
  });
  const releaseBombHold = () => bomberGame.setSpaceHeld(false);
  bomberDropBtn.addEventListener('pointerup', releaseBombHold);
  bomberDropBtn.addEventListener('pointercancel', releaseBombHold);
  bomberDropBtn.addEventListener('pointerleave', releaseBombHold);
}

// Mobil D-pad i Bomberman 2D + sammenleggbar chat
const bomberChatToggleBtn = document.getElementById('bomber-chat-toggle-btn');
if (bomberChatToggleBtn && bomberOverlayEl) {
  bomberChatToggleBtn.addEventListener('click', () => {
    bomberChatToggleBtn.blur();
    bomberOverlayEl.classList.toggle('mobile-chat-open');
  });
}
const bomberDpadEl = document.getElementById('bomber-mobile-dpad');
const bomberDpadDirs = { U: [0, -1], D: [0, 1], L: [-1, 0], R: [1, 0] };
let activeDpadDir = null;
let activeDpadPointerId = null;
const dpadButtons = Array.from(document.querySelectorAll('.bomber-dpad-btn'));
function clearDpadVisuals() {
  for (const b of dpadButtons) b.classList.remove('is-pressed');
}
function setDpadDir(dirKey) {
  if (activeDpadDir === dirKey) return;
  activeDpadDir = dirKey;
  clearDpadVisuals();
  clearBomberMoveStacks();
  pressedKeys.clear();
  if (!dirKey || !bomberDpadDirs[dirKey]) {
    bomberGame.setMovement(0, 0);
    return;
  }
  const activeBtn = dpadButtons.find((b) => b.dataset.dir === dirKey);
  if (activeBtn) activeBtn.classList.add('is-pressed');
  const vec = bomberDpadDirs[dirKey];
  bomberGame.setMovement(vec[0], vec[1]);
}
function stopDpadMove() {
  activeDpadPointerId = null;
  setDpadDir(null);
}
function updateDpadFromPoint(clientX, clientY) {
  if (!bomberDpadEl) return;
  const rect = bomberDpadEl.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const dx = clientX - cx;
  const dy = clientY - cy;
  const dist = Math.hypot(dx, dy);
  if (dist < 14) {
    setDpadDir(null);
    return;
  }
  // Streng 4-veis retning fra tommelens posisjon (hold & gli fritt uten hjørnedans!)
  if (Math.abs(dx) >= Math.abs(dy)) {
    setDpadDir(dx >= 0 ? 'R' : 'L');
  } else {
    setDpadDir(dy >= 0 ? 'D' : 'U');
  }
}
if (bomberDpadEl) {
  bomberDpadEl.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    activeDpadPointerId = e.pointerId;
    try { bomberDpadEl.setPointerCapture(e.pointerId); } catch {}
    audio.unlock();
    updateDpadFromPoint(e.clientX, e.clientY);
  });
  bomberDpadEl.addEventListener('pointermove', (e) => {
    if (activeDpadPointerId === null || e.pointerId !== activeDpadPointerId) return;
    e.preventDefault();
    e.stopPropagation();
    updateDpadFromPoint(e.clientX, e.clientY);
  });
  const endDpad = (e) => {
    if (activeDpadPointerId !== null && e.pointerId === activeDpadPointerId) {
      e.preventDefault();
      e.stopPropagation();
      try { bomberDpadEl.releasePointerCapture(e.pointerId); } catch {}
      stopDpadMove();
    }
  };
  bomberDpadEl.addEventListener('pointerup', endDpad);
  bomberDpadEl.addEventListener('pointercancel', endDpad);
}
window.addEventListener('pointerup', (e) => {
  if (activeDpadPointerId !== null && e.pointerId === activeDpadPointerId) stopDpadMove();
});
window.addEventListener('pointercancel', (e) => {
  if (activeDpadPointerId !== null && e.pointerId === activeDpadPointerId) stopDpadMove();
});

// Hurtig-lydknapp (🔊/🔇) og PWA installasjonsknapp (📲 App)
const quickSoundBtn = document.getElementById('quick-sound-btn');
if (quickSoundBtn) {
  quickSoundBtn.addEventListener('click', () => {
    const s = audio.getSettings();
    const anyOn = s.musicEnabled || s.sfxEnabled;
    saveAudioSettings({ musicEnabled: !anyOn, sfxEnabled: !anyOn });
    quickSoundBtn.blur();
  });
}
let deferredPwaPrompt = null;
const pwaInstallBtn = document.getElementById('pwa-install-btn');
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredPwaPrompt = e;
  if (pwaInstallBtn) pwaInstallBtn.hidden = false;
});
if (pwaInstallBtn) {
  pwaInstallBtn.addEventListener('click', async () => {
    if (!deferredPwaPrompt) return;
    deferredPwaPrompt.prompt();
    try { await deferredPwaPrompt.userChoice; } catch {}
    deferredPwaPrompt = null;
    pwaInstallBtn.hidden = true;
  });
}

// 3-knapps Hurtigstart første gang (moro på 3 sek på både PC og mobil!)
const QUICKSTART_KEY = 'lootbuds_seen_quickstart_v1';
const quickstartModalEl = document.getElementById('quickstart-modal');
const qsBomberBtn = document.getElementById('qs-bomber-btn');
const qsLootBtn = document.getElementById('qs-loot-btn');
const qsTownBtn = document.getElementById('qs-town-btn');
function closeQuickstart() {
  try { localStorage.setItem(QUICKSTART_KEY, '1'); } catch {}
  if (quickstartModalEl) quickstartModalEl.hidden = true;
}
if (qsBomberBtn) {
  qsBomberBtn.addEventListener('click', () => {
    closeQuickstart();
    const seed = Date.now() ^ Math.floor(Math.random() * 0xffffff);
    const matchId = `bmb-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const slotConfigs = buildBomberSlots([
      { id: sessionPlayerId, name: sanitizeDisplayName(state.player.displayName, 'Deg'), appearance: state.player.appearance, equipped: getEquipped() },
    ]);
    startBomberMatch({ seed, matchId, slotConfigs });
  });
}
if (qsLootBtn) {
  qsLootBtn.addEventListener('click', () => {
    closeQuickstart();
    if (world.teleportPlayer) world.teleportPlayer(6.8, 5.2);
    audio.playSfx('coin');
    setStatus('🌾 Du står ved Solenga-portalen! Trykk Space / Enter for å starte Looting 2.0!');
  });
}
if (qsTownBtn) {
  qsTownBtn.addEventListener('click', () => {
    closeQuickstart();
    audio.playSfx('click');
    setStatus('🏠 Utforsk byen, hopp på trampolinen og fang luftballongens fallskjermkister!');
  });
}
if (bomberExitBtn) {
  bomberExitBtn.addEventListener('click', () => {
    bomberExitBtn.blur();
    closeBomberMatch(true);
  });
}
if (bomberChatInputEl) {
  bomberChatInputEl.addEventListener('keydown', (e) => {
    if (e.code === 'Escape' || e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      bomberChatInputEl.blur();
      return;
    }
    e.stopPropagation();
  });
}
if (bomberChatFormEl) {
  bomberChatFormEl.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!bomberChatInputEl) return;
    const raw = bomberChatInputEl.value.trim().slice(0, 100);
    bomberChatInputEl.value = '';
    bomberChatInputEl.blur();
    if (!raw) return;
    const safeText = censorText(raw).text;
    const myName = sanitizeDisplayName(state.player.displayName, 'Deg');
    addBomberChatLine(myName, safeText, false);
    if (activeRealm === 'bomber' && bomberMatchId) {
      broadcastBomberEvent({
        kind: 'chat',
        matchId: bomberMatchId,
        fromName: myName,
        text: safeText,
      });
    }
  });
}

world.startLoop();
Promise.resolve(loadGame()).finally(async () => {
  // Sjekk eventuell vervelenke (?ref=CODE) for +50 🪙 velkomstbonus
  const refRes = checkIncomingReferral(getOrCreateRefCode(sessionPlayerId));
  if (refRes.bonus > 0) {
    state.player.coins = (state.player.coins ?? 0) + refRes.bonus;
    render();
    await savePlayer(state.player);
    setStatus(`🎁 Velkommen via venns lenke (${refRes.ref})! Du fikk +${refRes.bonus} 🪙!`);
  }
  recordLevelBadge(state.player.level ?? 1);
  refreshViralBadge();
  refreshLeaderCrown();
  startTownLiveEvents();

  const incomingRoom = getIncomingRoomCode();
  const wantsBomberman =
    /^\/bomberman\/?$/i.test(window.location.pathname) ||
    new URLSearchParams(window.location.search).get('game') === 'bomberman' ||
    window.location.hash.toLowerCase() === '#bomberman' ||
    Boolean(incomingRoom);
  if (wantsBomberman && !activeRealm) {
    if (incomingRoom) {
      openBomberSetupModal({ roomCode: incomingRoom });
      setStatus(`🔑 I venterom ${incomingRoom}! Vent på venner eller trykk Start!`);
    } else {
      const seed = Date.now() ^ Math.floor(Math.random() * 0xffffff);
      const matchId = `bmb-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const slotConfigs = buildBomberSlots([
        {
          id: sessionPlayerId,
          name: sanitizeDisplayName(state.player.displayName, 'Deg'),
          appearance: state.player.appearance,
          equipped: getEquipped(),
        },
      ]);
      startBomberMatch({ seed, matchId, slotConfigs });
    }
  } else if (!wantsBomberman && !activeRealm && quickstartModalEl) {
    let seen = false;
    try { seen = localStorage.getItem(QUICKSTART_KEY) === '1'; } catch {}
    if (!seen) quickstartModalEl.hidden = false;
  }
});
initTownHallProposals();
startTipBubbleScheduler();
updateHudLoop();
