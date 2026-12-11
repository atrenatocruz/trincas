# App iOS (Capacitor)

A app iOS é a mesma app web, dentro de um projeto nativo em `ios/`. Fala com o Convex de produção (`.env.ios`).

## Atualizar a app depois de mudar o código

```
npm run build:ios
```

Faz o build web em `dist-ios/` e copia-o para `ios/App/App/public`.

## Compilar e enviar (precisa de macOS com Xcode, ou de um Mac na nuvem como o Codemagic)

1. `npm ci && npm run build:ios`
2. `npm run open:ios` (abre o Xcode).
3. Em *Signing & Capabilities*, escolher a equipa da conta Apple Developer. Bundle ID: `com.atrenatocruz.trincas`.
4. *Product → Archive* → *Distribute App* → App Store Connect → TestFlight.

## Notas

- Ícone e ecrã de arranque: `npm run generate-icons`.
- Os convites partilhados na app abrem o site público (`VITE_SHARE_ORIGIN` + `VITE_SHARE_BASE`).
- Sem service worker na app: os ficheiros vão dentro do pacote, cada versão nova sai pela App Store.
