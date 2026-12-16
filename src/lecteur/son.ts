// L'ambiance sonore : un souffle d'air fabriqué par le navigateur, sans fichier ni licence. Il ne démarre qu'à la
// demande du visiteur — les navigateurs refusent tout son avant un geste.
import { hasard } from '../noyau/temps';
import type { Son } from '../noyau/types';

interface Voie {
  filtre: BiquadFilterNode;
  gain: GainNode;
  houle: GainNode;
}

const FONDU = 1.5;

export const sonDisponible = (): boolean => typeof window !== 'undefined' && typeof window.AudioContext !== 'undefined';

export class Ambiance {
  private contexte: AudioContext | null = null;
  private bruit: AudioBuffer | null = null;
  private voies = new Map<string, Voie>();

  /** Fait entendre ces sons, et taire les autres, en fondu. À appeler une première fois depuis un clic. */
  regler(sons: Son[]): void {
    if (!sonDisponible()) return;
    const c = (this.contexte ??= new AudioContext());
    void c.resume();
    const t = c.currentTime;
    for (const son of sons) {
      const voie = this.voies.get(son.id) ?? this.ouvrir(c, son.id);
      voie.gain.gain.setTargetAtTime(son.volume * 0.5, t, FONDU / 3);
      voie.houle.gain.setTargetAtTime(son.volume * 0.2, t, FONDU / 3);
      voie.filtre.frequency.setTargetAtTime(son.ton, t, FONDU / 3);
    }
    for (const [id, voie] of this.voies) {
      if (sons.some((s) => s.id === id)) continue;
      voie.gain.gain.setTargetAtTime(0, t, FONDU / 3);
      voie.houle.gain.setTargetAtTime(0, t, FONDU / 3);
    }
  }

  couper(): void {
    this.regler([]);
    const c = this.contexte;
    if (c) window.setTimeout(() => this.voies.size > 0 && [...this.voies.values()].every((v) => v.gain.gain.value < 0.01) && void c.suspend(), FONDU * 2000);
  }

  private ouvrir(c: AudioContext, id: string): Voie {
    const source = c.createBufferSource();
    source.buffer = this.bruit ??= bruitBrun(c);
    source.loop = true;
    const filtre = c.createBiquadFilter();
    filtre.type = 'lowpass';
    filtre.Q.value = 0.4;
    const gain = c.createGain();
    gain.gain.value = 0;
    // Une houle lente sur le volume : l'air ne souffle jamais d'un trait.
    const lent = c.createOscillator();
    lent.frequency.value = 0.07 + hasard(this.voies.size + 1) * 0.05;
    const houle = c.createGain();
    houle.gain.value = 0;
    lent.connect(houle).connect(gain.gain);
    source.connect(filtre).connect(gain).connect(c.destination);
    source.start();
    lent.start();
    const voie = { filtre, gain, houle };
    this.voies.set(id, voie);
    return voie;
  }
}

/** Six secondes de bruit grave, toujours les mêmes, dont la fin se fond dans le début : la boucle ne claque pas. */
function bruitBrun(c: AudioContext): AudioBuffer {
  const longueur = c.sampleRate * 6;
  const raccord = Math.floor(c.sampleRate * 0.5);
  const brut = new Float32Array(longueur + raccord);
  let dernier = 0;
  for (let i = 0; i < brut.length; i++) {
    dernier = (dernier + 0.02 * (hasard(i) * 2 - 1)) / 1.02;
    brut[i] = dernier * 3.5;
  }
  const tampon = c.createBuffer(1, longueur, c.sampleRate);
  const donnees = tampon.getChannelData(0);
  for (let i = 0; i < longueur; i++) {
    const u = i < raccord ? i / raccord : 1;
    donnees[i] = (brut[i] ?? 0) * u + (brut[longueur + i] ?? 0) * (1 - u);
  }
  return tampon;
}
