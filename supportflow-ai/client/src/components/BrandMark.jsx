export default function BrandMark({
  size = 32,
  showWordmark = true,
  wordmarkClassName = 'font-bold text-white text-sm tracking-tight whitespace-nowrap',
  className = '',
}) {
  return (
    <span className={`inline-flex items-center gap-2.5 min-w-0 ${className}`}>
      <img
        src="/brand/supportflow-icon.png"
        alt=""
        width={size}
        height={size}
        className="shrink-0 rounded-[9px] object-contain"
        decoding="async"
        draggable="false"
      />
      {showWordmark && (
        <span className={wordmarkClassName}>SupportFlow AI</span>
      )}
    </span>
  );
}
