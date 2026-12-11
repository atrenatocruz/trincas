// O Capacitor 9 CLI ainda escreve o pacote antigo `capacitor-swift-pm` (que não tem versões 9.x)
// no Package.swift da app. Os plugins já usam `ionic-team/capacitor.git`; alinhamos a app com eles.
// Corre depois de cada `cap sync ios` (ver `npm run build:ios`).
import { readFileSync, writeFileSync } from 'node:fs'

const file = new URL('../ios/App/CapApp-SPM/Package.swift', import.meta.url)
const before = readFileSync(file, 'utf8')
const after = before
  .replace(
    'https://github.com/ionic-team/capacitor-swift-pm.git',
    'https://github.com/ionic-team/capacitor.git',
  )
  .replaceAll('package: "capacitor-swift-pm"', 'package: "capacitor"')
writeFileSync(file, after)
console.log(before === after ? 'Package.swift já estava certo' : 'Package.swift: capacitor-swift-pm → capacitor.git')
