import { parseLook, type CharacterId, type SkinTone } from '@sixtysix/shared'
import type { RunnerColors } from './body'

/**
 * The runner dressed as your look: a cloak and trim per character (roughly
 * the colours of their painted portrait, Joseph's in red and blue for his
 * coat), what they wear on the head, hair and beard, and your skin tone.
 */

const CLOAKS: Record<CharacterId, [cloak: string, trim: string]> = {
  david: ['#3456a6', '#b8432f'],
  moses: ['#7a4a2a', '#e2c27a'],
  esther: ['#7b3fa0', '#e7b63e'],
  ruth: ['#c9822b', '#6b8f3a'],
  abraham: ['#8a6a4a', '#2f5f8a'],
  sarah: ['#b5546a', '#e7d0a0'],
  noah: ['#5b7d4a', '#c49a5a'],
  rebekah: ['#2f8a8a', '#d9a441'],
  joseph: ['#c4472f', '#2f6fb8'],
  miriam: ['#d17a3a', '#3a6fa8'],
  deborah: ['#556b2f', '#c9902e'],
  gideon: ['#8b3a2a', '#c9b07a'],
  hannah: ['#4a6fa8', '#e8d3b0'],
  samuel: ['#e8dcc0', '#2f5fae'],
  elijah: ['#6b4a32', '#b88a4a'],
  naomi: ['#6a5a8a', '#c9a76a'],
  daniel: ['#7a2a3a', '#e7b63e'],
  mary: ['#2f5fae', '#f1e6cf'],
  peter: ['#6b7a4a', '#a8653a'],
  john: ['#b8432f', '#e8d3b0'],
  martha: ['#a86a3a', '#4f7a5a'],
  lydia: ['#6b2a7a', '#e7b63e'],
  paul: ['#7a5a3a', '#3a5a7a'],
  priscilla: ['#3a7a6a', '#c46a4a'],
}

const DARK = '#2e1c14'
const BROWN = '#5a3722'
const GREY = '#c9c2b6'

/** Head covering, beard and hair. */
const HEADS: Record<CharacterId, [NonNullable<RunnerColors['head']>, NonNullable<RunnerColors['beard']>, string]> = {
  david: ['curls', 'none', '#7a3f22'],
  moses: ['cloth', 'long', GREY],
  esther: ['veil', 'none', DARK],
  ruth: ['veil', 'none', BROWN],
  abraham: ['cloth', 'long', GREY],
  sarah: ['veil', 'none', GREY],
  noah: ['cloth', 'long', GREY],
  rebekah: ['veil', 'none', DARK],
  joseph: ['curls', 'none', DARK],
  miriam: ['veil', 'none', BROWN],
  deborah: ['veil', 'none', DARK],
  gideon: ['curls', 'short', DARK],
  hannah: ['veil', 'none', BROWN],
  samuel: ['curls', 'none', BROWN],
  elijah: ['cloth', 'long', BROWN],
  naomi: ['veil', 'none', GREY],
  daniel: ['curls', 'short', DARK],
  mary: ['veil', 'none', BROWN],
  peter: ['curls', 'short', '#6a4a34'],
  john: ['curls', 'none', '#6e4526'],
  martha: ['veil', 'none', BROWN],
  lydia: ['veil', 'none', DARK],
  paul: ['cloth', 'short', DARK],
  priscilla: ['veil', 'none', DARK],
}

const SKIN: Record<SkinTone, string> = { light: '#f2c8a6', olive: '#c98e62', dark: '#7a4a2e' }

export function runnerColors(look: string): RunnerColors {
  const { base, tone } = parseLook(look)
  const [cloak, trim] = CLOAKS[base]
  const [head, beard, hair] = HEADS[base]
  return { cloak, trim, skin: SKIN[tone], head, beard, hair }
}
