export const assets = {
  heroBackground: '/images/backgrounds/cinemora-landing-hero.jpg',
  orbHero: '/images/studio-environments/cinemora-ai-orb-hero.jpg',
  controlRoom: '/images/studio-environments/futuristic-creative-control-room.jpg',
  workstation: '/images/studio-environments/ai-creator-workstation.jpg',
  directorStudio: '/images/studio-environments/holographic-director-studio.jpg',
  storyScenes: {
    enchantedForest: '/images/story-scenes/enchanted-forest-path.jpg',
    glowingForest: '/images/story-scenes/magical-glowing-forest.jpg',
    woodlandPortal: '/images/story-scenes/mystical-woodland-portal.jpg',
    sunlitForest: '/images/story-scenes/sunlit-fantasy-forest.jpg',
  },
} as const;

export const SAMPLE_SCENE_IMAGES = [
  assets.storyScenes.enchantedForest,
  assets.storyScenes.glowingForest,
  assets.storyScenes.woodlandPortal,
  assets.storyScenes.sunlitForest,
];
