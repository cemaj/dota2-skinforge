import { cn } from 'cn'
import { Sparkles } from 'lucide-react'
import { useState } from 'react'

interface AbilityEffectImageProps {
  image?: string
  className?: string
}

function AbilityEffectImage({ image, className }: AbilityEffectImageProps) {
  const [failed, setFailed] = useState(false)
  if (!image || failed) {
    return <Sparkles aria-hidden="true" className={cn('m-auto size-6 text-purple-300/70', className)} />
  }
  return <img src={image} alt="" loading="lazy" className={cn('size-full object-cover', className)} onError={() => setFailed(true)} />
}

export default AbilityEffectImage
