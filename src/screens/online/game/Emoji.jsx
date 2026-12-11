// Emojis das reações. Em aparelhos Apple usa os emojis do sistema (os da Apple);
// nos outros usa imagens 3D (Fluent Emoji da Microsoft, licença MIT), para não ficarem feios.
const FILES = {
  '😂': 'joy',
  '👏': 'clap',
  '😤': 'steam',
  '😱': 'scream',
  '🔥': 'fire',
  '💩': 'poop',
  '🖕': 'middle',
}

const isApple =
  typeof navigator !== 'undefined' &&
  (/iPhone|iPad|iPod|Macintosh/.test(navigator.userAgent) || navigator.platform === 'MacIntel')

export function Emoji({ emoji, size }) {
  const file = FILES[emoji]
  if (isApple || !file) {
    return (
      <span
        className="emoji inline-block text-center leading-none"
        style={{ fontSize: size * 0.86, width: size }}
      >
        {emoji}
      </span>
    )
  }
  return (
    <img
      src={`${import.meta.env.BASE_URL}emoji/${file}.webp`}
      alt={emoji}
      width={size}
      height={size}
      draggable={false}
      className="inline-block select-none"
    />
  )
}
