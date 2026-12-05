export default function Logo({ light, small }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <svg width={small ? 28 : 34} height={small ? 28 : 34} viewBox="0 0 32 32" aria-hidden="true">
        <rect width="32" height="32" rx="8" fill={light ? '#F2F4F1' : '#142B26'} />
        <path d="M9 25V12l7-5 7 5v13" fill="none" stroke={light ? '#142B26' : '#F2F4F1'} strokeWidth="2.2" strokeLinejoin="round" />
        <rect x="12" y="14" width="3" height="3" fill="#E3A33B" /><rect x="17" y="14" width="3" height="3" fill={light ? '#142B26' : '#F2F4F1'} />
        <rect x="12" y="19" width="3" height="3" fill={light ? '#142B26' : '#F2F4F1'} /><rect x="17" y="19" width="3" height="3" fill="#E3A33B" />
      </svg>
      <span className={`font-display font-bold leading-none ${small ? 'text-[19px]' : 'text-[22px]'} ${light ? 'text-white' : 'text-ink'}`}>
        HRMS
      </span>
    </span>
  );
}
