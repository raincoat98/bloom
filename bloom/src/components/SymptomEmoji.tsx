import type { FluentEmojiComponent } from '@fluentui-emoji/react';
import AdhesiveBandage from '@fluentui-emoji/react/modern/adhesive-bandage';
import Balloon from '@fluentui-emoji/react/modern/balloon';
import FaceSavoringFood from '@fluentui-emoji/react/modern/face-savoring-food';
import FaceWithHeadBandage from '@fluentui-emoji/react/modern/face-with-head-bandage';
import NauseatedFace from '@fluentui-emoji/react/modern/nauseated-face';
import PerformingArts from '@fluentui-emoji/react/modern/performing-arts';
import PersonInBedDefault from '@fluentui-emoji/react/modern/person-in-bed-default';
import WearyFace from '@fluentui-emoji/react/modern/weary-face';
import SmilingFaceWithSmilingEyes from '@fluentui-emoji/react/modern/smiling-face-with-smiling-eyes';
import StarStruck from '@fluentui-emoji/react/modern/star-struck';
import GrinningFaceWithSmilingEyes from '@fluentui-emoji/react/modern/grinning-face-with-smiling-eyes';
import RelievedFace from '@fluentui-emoji/react/modern/relieved-face';
import FaceWithSpiralEyes from '@fluentui-emoji/react/modern/face-with-spiral-eyes';
import MendingHeart from '@fluentui-emoji/react/modern/mending-heart';
import Droplet from '@fluentui-emoji/react/modern/droplet';
import ConfoundedFace from '@fluentui-emoji/react/modern/confounded-face';
import PerseveringFace from '@fluentui-emoji/react/modern/persevering-face';
import Toilet from '@fluentui-emoji/react/modern/toilet';
import ForkAndKnifeWithPlate from '@fluentui-emoji/react/modern/fork-and-knife-with-plate';
import CrescentMoon from '@fluentui-emoji/react/modern/crescent-moon';
import YawningFace from '@fluentui-emoji/react/modern/yawning-face';
import AnxiousFaceWithSweat from '@fluentui-emoji/react/modern/anxious-face-with-sweat';
import UnamusedFace from '@fluentui-emoji/react/modern/unamused-face';
import PensiveFace from '@fluentui-emoji/react/modern/pensive-face';
import type { SymptomId } from '../data/symptoms';

const ICON_BY_SYMPTOM: Record<SymptomId, FluentEmojiComponent> = {
  cramps: ConfoundedFace,
  dizziness: FaceWithSpiralEyes,
  'breast-tenderness': MendingHeart,
  swelling: Droplet,
  nausea: NauseatedFace,
  constipation: PerseveringFace,
  diarrhea: Toilet,
  'appetite-loss': ForkAndKnifeWithPlate,
  insomnia: CrescentMoon,
  drowsiness: YawningFace,
  anxiety: AnxiousFaceWithSweat,
  irritability: UnamusedFace,
  'low-mood': PensiveFace,
  headache: FaceWithHeadBandage,
  fatigue: WearyFace,
  bloating: Balloon,
  'mood-swings': PerformingArts,
  backache: PersonInBedDefault,
  'skin-trouble': AdhesiveBandage,
  cravings: FaceSavoringFood,
  good: SmilingFaceWithSmilingEyes,
  energetic: StarStruck,
  happy: GrinningFaceWithSmilingEyes,
  calm: RelievedFace,
};

interface SymptomEmojiProps {
  symptom: SymptomId;
  className?: string;
}

export default function SymptomEmoji({ symptom, className }: SymptomEmojiProps) {
  const Icon = ICON_BY_SYMPTOM[symptom];
  return <Icon className={className} focusable="false" aria-hidden="true" />;
}
