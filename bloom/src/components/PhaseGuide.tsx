import { useState, type ReactNode } from 'react';
import type { FluentEmojiComponent } from '@fluentui-emoji/react';
import ChocolateBar from '@fluentui-emoji/react/modern/chocolate-bar';
import ForkAndKnifeWithPlate from '@fluentui-emoji/react/modern/fork-and-knife-with-plate';
import Handshake from '@fluentui-emoji/react/modern/handshake';
import HotBeverage from '@fluentui-emoji/react/modern/hot-beverage';
import HotSprings from '@fluentui-emoji/react/modern/hot-springs';
import Pill from '@fluentui-emoji/react/modern/pill';
import SparklingHeart from '@fluentui-emoji/react/modern/sparkling-heart';
import Sparkles from '@fluentui-emoji/react/modern/sparkles';
import { ChevronDown, HeartHandshake } from 'lucide-react';
import { useI18n } from '../i18n';
import type { CyclePrediction } from '../utils/cycle';
import {
  phaseGuides,
  periodSupplies,
  suppliesPhases,
  suppliesTip,
} from '../data/phaseGuides';

const SUPPLY_ICONS: Record<string, FluentEmojiComponent> = {
  '생리대 / 탐폰': Sparkles,
  생리대: Sparkles,
  진통제: Pill,
  '진통제 (이지엔 이브)': Pill,
  '온열팩 / 물주머니': HotSprings,
  '따뜻한 물주머니': HotSprings,
  '견과류·초콜릿': ChocolateBar,
  '건강한 간식 (견과류, 다크 초콜릿)': ChocolateBar,
  '따뜻한 허브차': HotBeverage,
  '허브차 (생강차, 카모마일)': HotBeverage,
};

export default function PhaseGuide({ prediction }: { prediction: CyclePrediction }) {
  const { t } = useI18n();
  const [isExpanded, setIsExpanded] = useState(false);
  const { currentPhase: phase, isFertile, notStartedYet } = prediction;
  if (notStartedYet) {
    return (
      <section className="paper care">
        <strong className="text-lg font-extrabold">{t('오늘의 케어')}</strong>
        <p className="mt-1 text-sm text-gray-600 dark:text-stone-300">{t('시작 전')}</p>
      </section>
    );
  }

  const guide = phaseGuides[phase];
  const title = phase === '여포기' && isFertile ? '가임기' : guide.title;
  const showSupplies = Boolean(suppliesPhases[phase]);

  return (
    <section className="paper care">
      <button
        type="button"
        onClick={() => setIsExpanded((v) => !v)}
        aria-expanded={isExpanded}
        className="group flex w-full items-center gap-3 text-left sm:gap-4"
      >
        <span className="hidden h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary-50 text-primary-600 dark:bg-stone-800 dark:text-primary-300 sm:flex">
          <HeartHandshake size={25} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <strong className="text-lg font-extrabold">{t('오늘의 케어')}</strong>
            <span className="text-sm font-bold text-primary-600 dark:text-primary-300">{t(title)}</span>
          </span>
          <span className="mt-1 block break-keep text-sm leading-relaxed text-gray-600 dark:text-stone-300">
            {guide.summary.map((line) => t(line)).join(' ')}
          </span>
        </span>
        <span className="flex items-center gap-2 text-sm text-gray-500 group-hover:text-primary-600 dark:text-stone-400">
          <span className="hidden sm:inline">{isExpanded ? t('접기') : t('더보기')}</span>
          <ChevronDown size={18} className={`transition-transform ${isExpanded ? 'rotate-180' : ''}`} />
        </span>
      </button>

      {isExpanded && (
        <div className="mt-5 space-y-4 border-t border-sand-200/60 dark:border-stone-800 pt-5">
          <GuideBlock
            icon={<ForkAndKnifeWithPlate className="h-3.5 w-3.5" focusable="false" />}
            title={t('추천 음식')}
          >
            <div className="flex flex-wrap gap-1.5">
              {guide.foods.map((food) => (
                <span
                  key={food}
                  className="rounded-full bg-primary-50 px-3 py-1 text-sm font-medium text-primary-700 dark:bg-stone-800 dark:text-primary-300"
                >
                  {t(food)}
                </span>
              ))}
            </div>
          </GuideBlock>

          <GuideBlock
            icon={<Pill className="h-3.5 w-3.5" focusable="false" />}
            title={t('추천 영양제')}
          >
            <div className="grid gap-2 sm:grid-cols-2">
              {guide.supplements.map((s) => (
                <div
                  key={s.name}
                  className="flex items-start gap-2.5 rounded-xl bg-sand-50/70 p-2.5 ring-1 ring-sand-200/60 dark:bg-stone-800/60 dark:ring-stone-700/60"
                >
                  <span className="shrink-0 rounded-md bg-white px-2 py-0.5 text-xs font-semibold text-gray-800 shadow-2xs ring-1 ring-gray-200/70 dark:bg-stone-700 dark:text-stone-200 dark:ring-stone-600 break-keep">
                    {t(s.name)}
                  </span>
                  <span className="text-xs leading-relaxed text-gray-600 dark:text-stone-300 break-keep">
                    {t(s.desc)}
                  </span>
                </div>
              ))}
            </div>
          </GuideBlock>

          {guide.libido && (
            <GuideBlock
              icon={<SparklingHeart className="h-3.5 w-3.5" focusable="false" />}
              title={t('몸과 마음의 변화')}
            >
              <p className="rounded-xl bg-rose-50/70 p-3 text-xs leading-relaxed text-gray-700 ring-1 ring-rose-100 dark:bg-rose-950/40 dark:text-rose-200 dark:ring-rose-900/50 break-keep">
                {t(guide.libido)}
              </p>
            </GuideBlock>
          )}

          <GuideBlock
            icon={<Handshake className="h-3.5 w-3.5" focusable="false" />}
            title={t('파트너 케어 팁')}
          >
            <p className="rounded-xl bg-primary-50/60 p-3 text-xs leading-relaxed text-gray-700 ring-1 ring-primary-100/60 dark:bg-primary-950/40 dark:text-primary-200 dark:ring-primary-900/50 break-keep">
              {t(guide.partnerTip)}
            </p>
          </GuideBlock>

          {showSupplies && (
            <GuideBlock
              icon={<Sparkles className="h-3.5 w-3.5" focusable="false" />}
              title={t('주기 케어 준비물')}
            >
              <div className="space-y-2.5">
                <ul className="flex flex-wrap gap-2">
                  {periodSupplies.map((item) => {
                    const Icon = SUPPLY_ICONS[item.label] ?? Sparkles;
                    return (
                      <li
                        key={item.label}
                        className="inline-flex items-center gap-2 rounded-xl bg-sand-50/90 px-3 py-2 text-xs font-medium text-gray-700 ring-1 ring-sand-200/70 shadow-2xs dark:bg-stone-800/80 dark:text-stone-300 dark:ring-stone-700 break-keep"
                      >
                        <Icon className="h-4 w-4 shrink-0" focusable="false" />
                        <span>{t(item.label)}</span>
                      </li>
                    );
                  })}
                </ul>
                <p className="flex items-center gap-2 rounded-xl bg-amber-50/70 px-3.5 py-2.5 text-xs leading-relaxed text-amber-900 ring-1 ring-amber-100 dark:bg-amber-950/50 dark:text-amber-200 dark:ring-amber-900/50 break-keep">
                  <span aria-hidden="true" className="shrink-0">
                    💡
                  </span>
                  <span>{t(suppliesTip)}</span>
                </p>
              </div>
            </GuideBlock>
          )}
        </div>
      )}
    </section>
  );
}

interface GuideBlockProps {
  icon: ReactNode;
  title: string;
  children: ReactNode;
}

function GuideBlock({ icon, title, children }: GuideBlockProps) {
  return (
    <div className="space-y-2">
      <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-stone-200">
        <span
          aria-hidden="true"
          className="flex h-5 w-5 items-center justify-center rounded-md bg-sand-100/80 text-gray-600 dark:bg-stone-800 dark:text-stone-400"
        >
          {icon}
        </span>
        {title}
      </h3>
      {children}
    </div>
  );
}
