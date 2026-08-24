import type { OllamaModel } from '../../../shared/types'

export interface ModelQuality {
  /** Short label shown in the dropdown and on the chip. */
  label: string
  /** Fuller sentence for the tooltip. */
  detail: string
  /** Tailwind classes for the chip. */
  chip: string
}

/**
 * Rates a model by parameter count so a teacher can see at a glance that a
 * small model will give weaker answers.
 *
 * Parameter count is a coarse proxy for quality — a well-trained 8B can beat a
 * poor 20B — but it is the only signal Ollama reliably reports, and the
 * direction it points is right: on this task, smaller models make more mistakes
 * and drift out of the MakeCode subset more often. The wording is deliberately
 * blunt about that.
 */
export function rateModel(model: Pick<OllamaModel, 'parameterCount'>): ModelQuality {
  const b = model.parameterCount

  if (b === 0) {
    return {
      label: 'Unknown',
      detail: "I can't tell how big this model is, so I can't guess how good its answers will be.",
      chip: 'bg-slate-200 text-slate-600'
    }
  }
  if (b >= 20) {
    return {
      label: 'Best answers',
      detail: 'A large model. Slowest to reply, but the most accurate and the best at explaining.',
      chip: 'bg-grass-100 text-grass-700'
    }
  }
  if (b >= 12) {
    return {
      label: 'Very good',
      detail: 'A good balance of speed and accuracy. Occasional mistakes.',
      chip: 'bg-grass-100 text-grass-700'
    }
  }
  if (b >= 7) {
    return {
      label: 'Good',
      detail:
        'Fast, and usually right. Will sometimes suggest code that does not work in MakeCode.',
      chip: 'bg-sky-100 text-sky-700'
    }
  }
  if (b >= 3) {
    return {
      label: 'Basic — makes mistakes',
      detail:
        'A small model. Quick, but expect wrong answers and code that needs fixing. Check the problems panel carefully.',
      chip: 'bg-amber-100 text-amber-700'
    }
  }
  return {
    label: 'Very basic — often wrong',
    detail:
      'A very small model. It will often give incorrect answers and suggest Python that MakeCode cannot run. Use a bigger model if the computer can manage one.',
    chip: 'bg-rose-100 text-rose-700'
  }
}

/** Sorts strongest first, so the best available model is the obvious pick. */
export function byQualityDescending(a: OllamaModel, b: OllamaModel): number {
  return b.parameterCount - a.parameterCount || a.name.localeCompare(b.name)
}
