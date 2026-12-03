let audioContext = null;

const SOUND_KEY = "gochat_notification_sound";

// Vérifier si les sons sont activés
export const isSoundEnabled = () => {
  return localStorage.getItem(SOUND_KEY) !== "false";
};

// Activer ou désactiver les sons
export const setSoundEnabled = (enabled) => {
  localStorage.setItem(SOUND_KEY, String(enabled));
};

// Initialiser le moteur audio après une interaction utilisateur
export const unlockNotificationSound = async () => {
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext;

    if (!AudioContext) return;

    if (!audioContext) {
      audioContext = new AudioContext();
    }

    if (audioContext.state === "suspended") {
      await audioContext.resume();
    }
  } catch (error) {
    console.error("Erreur initialisation audio :", error);
  }
};

// Générer un son de notification
const playTone = (frequency, startTime, duration, volume = 0.12) => {
  if (!audioContext || audioContext.state !== "running") return;

  const oscillator = audioContext.createOscillator();
  const gainNode = audioContext.createGain();

  oscillator.type = "sine";
  oscillator.frequency.value = frequency;

  gainNode.gain.setValueAtTime(volume, startTime);
  gainNode.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

  oscillator.connect(gainNode);
  gainNode.connect(audioContext.destination);

  oscillator.start(startTime);
  oscillator.stop(startTime + duration);
};

// Son pour un nouveau message
export const playMessageSound = () => {
  if (!isSoundEnabled() || !audioContext) return;

  const now = audioContext.currentTime;

  playTone(660, now, 0.12);
};

// Son pour une nouvelle demande
export const playRequestSound = () => {
  if (!isSoundEnabled() || !audioContext) return;

  const now = audioContext.currentTime;

  playTone(520, now, 0.15);
  playTone(720, now + 0.18, 0.18);
};
