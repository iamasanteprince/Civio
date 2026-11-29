import { useState, useMemo, useEffect } from 'react';
import {
  ExternalLink,
  Search,
  Filter,
  Calendar,
  Globe,
  Users,
  CheckCircle,
  Plane,
  Code2,
  Award,
  Megaphone,
  Sparkles,
  Target,
  TrendingUp,
} from 'lucide-react';
import type {
  Opportunity,
  OpportunityCategory,
  OpportunityFilterCategory,
  FundingType,
  TargetAudience,
} from '@/types';
import { opportunities } from '@/data/opportunities';

const CATEGORY_ICON: Record<OpportunityFilterCategory, typeof Award> = {
  Fellowship: Award,
  Scholarship: Award,
  Grant: TrendingUp,
  Internship: Code2,
  Conference: Megaphone,
};

const CATEGORY_STYLES: Record<OpportunityFilterCategory, { badge: string }> = {
  Fellowship: { badge: 'bg-amber-500/15 text-amber-300 border-amber-500/25' },
  Scholarship: { badge: 'bg-[#0498cc]/15 text-[#0498cc] border-[#0498cc]/25' },
  Grant: { badge: 'bg-purple-500/15 text-purple-300 border-purple-500/25' },
  Internship: { badge: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/25' },
  Conference: { badge: 'bg-[#0498cc]/15 text-[#0498cc] border-[#0498cc]/25' },
};

const FUNDING_STYLES: Record<FundingType, string> = {
  'Fully Funded': 'bg-emerald-500/15 text-emerald-300 border-emerald-500/25',
  'Partial Funding': 'bg-amber-500/15 text-amber-300 border-amber-500/25',
  'Virtual / Online': 'bg-[#0498cc]/15 text-[#0498cc] border-[#0498cc]/25',
  'Funding details vary': 'bg-slate-600/30 text-slate-300 border-slate-600/30',
};

const FUNDING_ICON: Record<FundingType, typeof Plane> = {
  'Fully Funded': Plane,
  'Partial Funding': TrendingUp,
  'Virtual / Online': Globe,
  'Funding details vary': Sparkles,
};

const AUDIENCE_STYLES: Record<TargetAudience, string> = {
  'African Youth': 'bg-[#0498cc]/15 text-[#0498cc] border-[#0498cc]/25',
  'Global / All Countries': 'bg-slate-600/30 text-slate-300 border-slate-600/30',
  'Developing Economies': 'bg-purple-500/15 text-purple-300 border-purple-500/25',
  'Eligibility varies': 'bg-slate-600/30 text-slate-300 border-slate-600/30',
};

const CATEGORIES: (OpportunityFilterCategory | 'All')[] = ['All', 'Fellowship', 'Scholarship', 'Grant', 'Internship', 'Conference'];
const FUNDING_TYPES: (FundingType | 'All')[] = ['All', 'Fully Funded', 'Partial Funding', 'Virtual / Online', 'Funding details vary'];
const AUDIENCES: (TargetAudience | 'All')[] = ['All', 'African Youth', 'Global / All Countries', 'Developing Economies', 'Eligibility varies'];
const CATEGORY_OPTIONS = CATEGORIES.filter((option): option is OpportunityFilterCategory => option !== 'All');
const FUNDING_OPTIONS = FUNDING_TYPES.filter((option): option is FundingType => option !== 'All');
const AUDIENCE_OPTIONS = AUDIENCES.filter((option): option is TargetAudience => option !== 'All');

interface OpportunityPreferences {
  interests: string;
  categories: OpportunityFilterCategory[];
  fundingTypes: FundingType[];
  audiences: TargetAudience[];
}

const PREFERENCES_STORAGE_KEY = 'civio-opportunity-preferences';
const EMPTY_PREFERENCES: OpportunityPreferences = {
  interests: '',
  categories: [],
  fundingTypes: [],
  audiences: [],
};

function getFilterCategory(category: OpportunityCategory): OpportunityFilterCategory {
  if (category === 'Youth & Civic Summit') return 'Conference';
  if (category === 'Tech & Business Internship') return 'Internship';
  if (category === 'Scholarship & Education') return 'Scholarship';
  return category;
}

function filterSavedOptions<T extends string>(value: unknown, options: readonly T[]): T[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (item): item is T => typeof item === 'string' && options.includes(item as T)
  );
}

function loadPreferences(): OpportunityPreferences {
  try {
    const saved = localStorage.getItem(PREFERENCES_STORAGE_KEY);
    if (!saved) return EMPTY_PREFERENCES;
    const parsed = JSON.parse(saved) as Record<string, unknown>;

    return {
      interests: typeof parsed.interests === 'string' ? parsed.interests : '',
      categories: filterSavedOptions(parsed.categories, CATEGORY_OPTIONS),
      fundingTypes: filterSavedOptions(parsed.fundingTypes, FUNDING_OPTIONS),
      audiences: filterSavedOptions(parsed.audiences, AUDIENCE_OPTIONS),
    };
  } catch (error) {
    console.warn('Could not load saved opportunity preferences.', error);
    return EMPTY_PREFERENCES;
  }
}

function getOpportunityMatch(opportunity: Opportunity, preferences: OpportunityPreferences) {
  const interests = preferences.interests
    .split(',')
    .map((interest) => interest.trim().toLowerCase())
    .filter(Boolean);
  const searchableText = [
    opportunity.title,
    opportunity.organization,
    opportunity.description,
    opportunity.region,
    opportunity.eligibility,
    opportunity.benefits,
    opportunity.deadline,
    getFilterCategory(opportunity.category),
    ...opportunity.keywords,
  ].join(' ').toLowerCase();
  const matchedInterests = interests.filter((interest) => searchableText.includes(interest));
  const filterCategory = getFilterCategory(opportunity.category);
  const matchedCategories = preferences.categories.includes(filterCategory);
  const matchedFunding = preferences.fundingTypes.includes(opportunity.fundingType);
  const matchedAudience = preferences.audiences.includes(opportunity.targetAudience);
  const score =
    (matchedCategories ? 4 : 0) +
    (matchedAudience ? 3 : 0) +
    (matchedFunding ? 2 : 0) +
    Math.min(matchedInterests.length, 3);
  const maximumScore =
    (preferences.categories.length ? 4 : 0) +
    (preferences.audiences.length ? 3 : 0) +
    (preferences.fundingTypes.length ? 2 : 0) +
    Math.min(interests.length, 3);
  const reasons = [
    ...(matchedCategories ? [filterCategory] : []),
    ...(matchedAudience ? [opportunity.targetAudience] : []),
    ...(matchedFunding ? [opportunity.fundingType] : []),
    ...matchedInterests.slice(0, 2),
  ];

  return {
    score,
    percentage: maximumScore ? Math.round((score / maximumScore) * 100) : 0,
    reasons,
  };
}

function PreferenceChoices<T extends string>({
  label,
  options,
  selectedValues,
  onToggle,
}: {
  label: string;
  options: T[];
  selectedValues: T[];
  onToggle: (option: T) => void;
}) {
  return (
    <fieldset className="mb-3 last:mb-0">
      <legend className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</legend>
      <div className="flex flex-wrap gap-1.5">
        {options.map((option) => {
          const selected = selectedValues.includes(option);
          return (
            <button
              key={option}
              type="button"
              aria-pressed={selected}
              onClick={() => onToggle(option)}
              className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                selected
                  ? 'border-[#003574] bg-[#003574] text-white'
                  : 'border-slate-800 bg-slate-900/50 text-slate-400 hover:border-slate-700 hover:text-slate-200'
              }`}
            >
              {option}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

function OpportunityCard({
  opportunity,
  match,
}: {
  opportunity: Opportunity;
  match?: ReturnType<typeof getOpportunityMatch>;
}) {
  const category = getFilterCategory(opportunity.category);
  const catStyle = CATEGORY_STYLES[category];
  const CatIcon = CATEGORY_ICON[category];
  const FundIcon = FUNDING_ICON[opportunity.fundingType];
  return (
    <div className="group relative flex flex-col overflow-hidden rounded-xl border border-slate-800 bg-slate-900 transition-[border-color,transform] duration-200 hover:-translate-y-0.5 hover:border-slate-700">
      <div className="p-5">
        {match && (
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full border border-[#0498cc]/30 bg-[#0498cc]/10 px-2.5 py-1 text-xs font-semibold text-[#0498cc]">
              <Sparkles className="h-3.5 w-3.5" />
              {match.percentage}% match
            </span>
            <span className="text-xs text-slate-500">
              {match.reasons.slice(0, 2).join(' · ')}
            </span>
          </div>
        )}
        <div className="flex items-start gap-3 mb-4">
          <div className="flex items-center justify-center rounded-lg bg-slate-700 w-11 h-11 flex-shrink-0">
            <CatIcon className="w-5 h-5 text-white" />
          </div>
          <div className="flex-1 min-w-0">
            <h3 className="text-base font-bold text-stone-900 leading-tight">{opportunity.title}</h3>
            <p className="text-xs text-slate-400 mt-1">{opportunity.organization}</p>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5 mb-3">
          <span className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold ${catStyle.badge}`}>
            <CatIcon className="w-3 h-3" />
            {category}
          </span>
          <span className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold ${FUNDING_STYLES[opportunity.fundingType]}`}>
            <FundIcon className="w-3 h-3" />
            {opportunity.fundingType}
          </span>
          <span className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold ${AUDIENCE_STYLES[opportunity.targetAudience]}`}>
            <Target className="w-3 h-3" />
            {opportunity.targetAudience}
          </span>
        </div>

        <p className="text-sm text-slate-400 leading-relaxed mb-3">{opportunity.description}</p>

        <div className="space-y-2 text-xs text-slate-400 mb-4">
          <div className="flex items-start gap-2">
            <CheckCircle className="w-3.5 h-3.5 text-emerald-400 flex-shrink-0 mt-0.5" />
            <span><span className="text-slate-500 font-semibold">Eligibility: </span>{opportunity.eligibility}</span>
          </div>
          <div className="flex items-start gap-2">
            <Sparkles className="w-3.5 h-3.5 text-amber-400 flex-shrink-0 mt-0.5" />
            <span><span className="text-slate-500 font-semibold">Benefits: </span>{opportunity.benefits}</span>
          </div>
          <div className="flex items-center gap-2">
            <Calendar className="w-3.5 h-3.5 text-slate-500 flex-shrink-0" />
            <span><span className="text-slate-500 font-semibold">Deadline: </span>{opportunity.deadline}</span>
          </div>
          <div className="flex items-center gap-2">
            <Globe className="w-3.5 h-3.5 text-slate-500 flex-shrink-0" />
            <span><span className="text-slate-500 font-semibold">Region: </span>{opportunity.region}</span>
          </div>
        </div>

        <div className="flex flex-wrap gap-1 mb-4">
          {opportunity.keywords.slice(0, 5).map((kw) => (
            <span key={kw} className="inline-flex items-center rounded-md bg-slate-800/60 border border-slate-700/50 px-1.5 py-0.5 text-[10px] font-medium text-slate-400">#{kw}</span>
          ))}
        </div>
      </div>

      <div className="border-t border-slate-800 p-4 mt-auto">
        <a href={opportunity.link} target="_blank" rel="noopener noreferrer" className="flex w-full items-center justify-center gap-2 rounded-md bg-[#003574] px-4 py-2.5 text-sm font-semibold text-white transition-colors duration-150 hover:bg-[#003574] active:scale-[0.99]">
          Apply / Official Portal <ExternalLink className="w-4 h-4" />
        </a>
      </div>
    </div>
  );
}

export default function OpportunitiesHub() {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<OpportunityFilterCategory | 'All'>('All');
  const [selectedFunding, setSelectedFunding] = useState<FundingType | 'All'>('All');
  const [selectedAudience, setSelectedAudience] = useState<TargetAudience | 'All'>('All');
  const [preferences, setPreferences] = useState<OpportunityPreferences>(loadPreferences);
  const [preferencesOpen, setPreferencesOpen] = useState(false);
  const [recommendationsOnly, setRecommendationsOnly] = useState(false);
  const [startOfToday, setStartOfToday] = useState(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return today;
  });

  useEffect(() => {
    const now = new Date();
    const nextDay = new Date(now);
    nextDay.setHours(24, 0, 0, 0);
    const timer = window.setTimeout(
      () => setStartOfToday(nextDay),
      Math.max(0, nextDay.getTime() - now.getTime())
    );
    return () => window.clearTimeout(timer);
  }, [startOfToday]);

  useEffect(() => {
    try {
      localStorage.setItem(PREFERENCES_STORAGE_KEY, JSON.stringify(preferences));
    } catch (error) {
      console.warn('Could not save opportunity preferences.', error);
    }
  }, [preferences]);

  const hasPreferences = Boolean(
    preferences.interests.trim() ||
    preferences.categories.length ||
    preferences.fundingTypes.length ||
    preferences.audiences.length
  );

  const allOpportunities = useMemo(
    () => opportunities.filter((opportunity) => {
      if (
        !opportunity.expiresAt ||
        opportunity.isRecurringAnnual ||
        /\brolling\b|\bopen cycle\b/i.test(opportunity.deadline)
      ) return true;

      const expiresAt = new Date(`${opportunity.expiresAt}T00:00:00`);
      return Number.isNaN(expiresAt.getTime()) || expiresAt >= startOfToday;
    }),
    [startOfToday]
  );

  const recommendations = useMemo(
    () =>
      allOpportunities
        .map((opportunity) => ({ opportunity, match: getOpportunityMatch(opportunity, preferences) }))
        .filter(({ match }) => match.score > 0)
        .sort((a, b) => b.match.score - a.match.score),
    [allOpportunities, preferences]
  );

  const filtered = useMemo(() => {
    let result = allOpportunities;

    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      result = result.filter(
        (o) =>
          o.title.toLowerCase().includes(q) ||
          o.organization.toLowerCase().includes(q) ||
          getFilterCategory(o.category).toLowerCase().includes(q) ||
          o.region.toLowerCase().includes(q) ||
          o.eligibility.toLowerCase().includes(q) ||
          o.benefits.toLowerCase().includes(q) ||
          o.description.toLowerCase().includes(q) ||
          o.deadline.toLowerCase().includes(q) ||
          o.keywords.some((keyword) => keyword.toLowerCase().includes(q))
      );
    }

    if (selectedCategory !== 'All') result = result.filter((o) => getFilterCategory(o.category) === selectedCategory);
    if (selectedFunding !== 'All') result = result.filter((o) => o.fundingType === selectedFunding);
    if (selectedAudience !== 'All') result = result.filter((o) => o.targetAudience === selectedAudience);

    if (recommendationsOnly) {
      const matchingIds = new Set(recommendations.map(({ opportunity }) => opportunity.id));
      result = result.filter((opportunity) => matchingIds.has(opportunity.id));
      result.sort((a, b) =>
        getOpportunityMatch(b, preferences).score - getOpportunityMatch(a, preferences).score
      );
    }

    return result;
  }, [searchQuery, selectedCategory, selectedFunding, selectedAudience, recommendationsOnly, recommendations, preferences, allOpportunities]);

  const fullyFundedCount = allOpportunities.filter((o) => o.fundingType === 'Fully Funded').length;
  const virtualCount = allOpportunities.filter((o) => o.fundingType === 'Virtual / Online').length;
  const africanYouthCount = allOpportunities.filter((o) => o.targetAudience === 'African Youth').length;

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-8 text-center">
        <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-stone-500">03 / Opportunities</p>
        <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-stone-900 tracking-tight leading-tight mb-3">
          Opportunities & Conferences
        </h1>
        <p className="text-slate-400 text-base sm:text-lg max-w-2xl mx-auto">
          Explore {allOpportunities.length} curated global fellowships, scholarships, grants, internships, and conferences.
        </p>
      </div>

      <div className="mb-6 flex flex-wrap items-center justify-center gap-3">
        <div className="inline-flex items-center gap-2 rounded-xl border border-emerald-500/20 bg-emerald-500/5 px-4 py-2">
          <Plane className="w-4 h-4 text-emerald-400" />
          <span className="text-sm font-semibold text-emerald-300">{fullyFundedCount}</span>
          <span className="text-xs text-slate-400">Fully Funded</span>
        </div>
        <div className="inline-flex items-center gap-2 rounded-xl border border-[#0498cc]/20 bg-[#0498cc]/5 px-4 py-2">
          <Globe className="w-4 h-4 text-[#0498cc]" />
          <span className="text-sm font-semibold text-[#0498cc]">{virtualCount}</span>
          <span className="text-xs text-slate-400">Virtual / Online</span>
        </div>
        <div className="inline-flex items-center gap-2 rounded-xl border border-[#0498cc]/20 bg-[#0498cc]/5 px-4 py-2">
          <Users className="w-4 h-4 text-[#0498cc]" />
          <span className="text-sm font-semibold text-[#0498cc]">{africanYouthCount}</span>
          <span className="text-xs text-slate-400">For African Youth</span>
        </div>
      </div>

      <div className="mb-6 rounded-xl border border-slate-800 bg-slate-900 p-5">
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-sm text-slate-400">
              <Filter className="w-4 h-4" />
              <span className="font-medium">Filters</span>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setPreferencesOpen((open) => !open)}
                aria-expanded={preferencesOpen}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#0498cc]/30 bg-[#0498cc]/10 px-3 py-1.5 text-xs font-semibold text-[#0498cc] transition hover:bg-[#0498cc]/20"
              >
                <Sparkles className="h-3.5 w-3.5" />
                {preferencesOpen ? 'Close personalization' : 'Personalize'}
              </button>
              <button
                type="button"
                onClick={() => setRecommendationsOnly((only) => !only)}
                disabled={!hasPreferences}
                aria-pressed={recommendationsOnly}
                className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-40 ${
                  recommendationsOnly
                    ? 'border-[#003574] bg-[#003574] text-white'
                    : 'border-slate-700 bg-slate-900/50 text-slate-300 hover:border-[#0498cc]/40'
                }`}
              >
                For you{hasPreferences ? ` · ${recommendations.length}` : ''}
              </button>
            </div>
          </div>

          <label className="relative block">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input
              type="search"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              aria-label="Search opportunities"
              placeholder="Search opportunities by title, organization, category, or benefits..."
              className="w-full rounded-xl border border-slate-700 bg-slate-800/60 py-2.5 pl-10 pr-4 text-sm text-slate-100 placeholder-slate-500 outline-none transition focus:border-[#0498cc]/50 focus:bg-slate-800"
            />
          </label>

          {preferencesOpen && (
            <div className="rounded-xl border border-[#0498cc]/20 bg-[#0498cc]/5 p-4">
              <div className="mb-4">
                <h2 className="text-sm font-semibold text-slate-200">What opportunities are you looking for?</h2>
                <p className="mt-1 text-xs text-slate-500">Your preferences stay in this browser and are only used to rank opportunities.</p>
              </div>
              <label className="mb-4 block">
                <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">Topics</span>
                <input
                  type="text"
                  value={preferences.interests}
                  onChange={(event) => setPreferences((current) => ({ ...current, interests: event.target.value }))}
                  placeholder="e.g. climate, coding, leadership"
                  className="w-full rounded-lg border border-slate-700 bg-slate-900/70 px-3 py-2 text-sm text-slate-100 placeholder-slate-500 outline-none transition focus:border-[#0498cc]/50"
                />
                <span className="mt-1 block text-[11px] text-slate-500">Separate topics with commas.</span>
              </label>

              <PreferenceChoices
                label="Categories"
                options={CATEGORY_OPTIONS}
                selectedValues={preferences.categories}
                onToggle={(option) =>
                  setPreferences((current) => ({
                    ...current,
                    categories: current.categories.includes(option)
                      ? current.categories.filter((value) => value !== option)
                      : [...current.categories, option],
                  }))
                }
              />
              <PreferenceChoices
                label="Funding"
                options={FUNDING_OPTIONS}
                selectedValues={preferences.fundingTypes}
                onToggle={(option) =>
                  setPreferences((current) => ({
                    ...current,
                    fundingTypes: current.fundingTypes.includes(option)
                      ? current.fundingTypes.filter((value) => value !== option)
                      : [...current.fundingTypes, option],
                  }))
                }
              />
              <PreferenceChoices
                label="Eligible audiences"
                options={AUDIENCE_OPTIONS}
                selectedValues={preferences.audiences}
                onToggle={(option) =>
                  setPreferences((current) => ({
                    ...current,
                    audiences: current.audiences.includes(option)
                      ? current.audiences.filter((value) => value !== option)
                      : [...current.audiences, option],
                  }))
                }
              />
              <div className="mt-4 flex items-center justify-between gap-3 border-t border-slate-800 pt-3">
                <p className="text-xs text-slate-500">
                  {hasPreferences
                    ? `${recommendations.length} matching opportunities found.`
                    : 'Choose at least one preference to see your matches.'}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setPreferences(EMPTY_PREFERENCES);
                    setRecommendationsOnly(false);
                  }}
                  disabled={!hasPreferences}
                  className="text-xs font-medium text-slate-400 transition hover:text-slate-200 disabled:opacity-40"
                >
                  Clear preferences
                </button>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 mb-2">Category</label>
              <div className="flex flex-wrap gap-1.5">
                {CATEGORIES.map((c) => (
                  <button key={c} onClick={() => setSelectedCategory(c)} className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-all ${selectedCategory === c ? 'border-[#003574] bg-[#003574] text-white' : 'border-slate-800 bg-slate-900/50 text-slate-400 hover:border-slate-700 hover:text-slate-200'}`}>{c}</button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 mb-2">Funding Type</label>
              <div className="flex flex-wrap gap-1.5">
                {FUNDING_TYPES.map((f) => (
                  <button key={f} onClick={() => setSelectedFunding(f)} className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-all ${selectedFunding === f ? 'border-[#003574] bg-[#003574] text-white' : 'border-slate-800 bg-slate-900/50 text-slate-400 hover:border-slate-700 hover:text-slate-200'}`}>{f}</button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 mb-2">Target Audience</label>
              <div className="flex flex-wrap gap-1.5">
                {AUDIENCES.map((a) => (
                  <button key={a} onClick={() => setSelectedAudience(a)} className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-all ${selectedAudience === a ? 'border-[#003574] bg-[#003574] text-white' : 'border-slate-800 bg-slate-900/50 text-slate-400 hover:border-slate-700 hover:text-slate-200'}`}>{a}</button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-500 pt-2 border-t border-slate-800">
            <Search className="w-3.5 h-3.5" />
            <span>
              Showing <span className="text-slate-300 font-semibold">{filtered.length}</span> of {allOpportunities.length} opportunities
              {recommendationsOnly && <> · <span className="text-[#0498cc]">ranked for you</span></>}
              {searchQuery.trim() && <> for "<span className="text-slate-300 font-semibold">{searchQuery}</span>"</>}
            </span>
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-slate-800 bg-slate-900 px-6 py-12 text-center">
          <Megaphone className="mx-auto mb-4 h-9 w-9 text-slate-600" />
          <p className="text-base font-semibold text-slate-200">No opportunities match these filters</p>
          <p className="mt-1 text-sm text-slate-400">Clear your search or broaden the selected criteria.</p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setSelectedCategory('All');
              setSelectedFunding('All');
              setSelectedAudience('All');
              setRecommendationsOnly(false);
            }}
            className="mt-5 inline-flex items-center rounded-lg border border-slate-700 bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-200 transition-colors hover:border-slate-600 hover:bg-slate-700"
          >
            Clear search &amp; filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((opp) => (
            <OpportunityCard
              key={opp.id}
              opportunity={opp}
              match={recommendationsOnly ? getOpportunityMatch(opp, preferences) : undefined}
            />
          ))}
        </div>
      )}
    </div>
  );
}
