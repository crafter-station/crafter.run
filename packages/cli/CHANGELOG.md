# @crafter/cli

## 0.17.0

### Minor Changes

- [#317](https://github.com/crafter-station/crafter.run/pull/317) [`fe7a4f3`](https://github.com/crafter-station/crafter.run/commit/fe7a4f3a11b07678643d208626ed41a9b3e34e1c) Thanks [@Railly](https://github.com/Railly)! - Add private file and image attachments to `crafter signals`: `attach`, `pull`, `detach`, and repeatable `--attach` on `send`, `ack`, `done`, and `take`, with SHA-256 verification and sensitive-file protection.

## 0.16.0

### Minor Changes

- [#312](https://github.com/crafter-station/crafter.run/pull/312) [`8bef0a3`](https://github.com/crafter-station/crafter.run/commit/8bef0a34e6a8e52986278c3e878390bfc11489a0) Thanks [@Railly](https://github.com/Railly)! - Add `crafter signals treasury` commands for the private Core Crafter Commons Treasury ledger, contributor provenance scoreboard and contribution-weighted resource requests.

### Patch Changes

- [#303](https://github.com/crafter-station/crafter.run/pull/303) [`c5615fa`](https://github.com/crafter-station/crafter.run/commit/c5615fa278e872b8db664620cf2a3634db00cb8e) Thanks [@CristianOlivera1](https://github.com/CristianOlivera1)! - Document Markdown signal bodies in the bundled `signals` skill, so agents send prompts and code as fenced blocks that the web app can copy.

## 0.15.0

### Minor Changes

- [#306](https://github.com/crafter-station/crafter.run/pull/306) [`c1bcf1d`](https://github.com/crafter-station/crafter.run/commit/c1bcf1dfc4cc119cec7b091db19193fd654cdf3f) Thanks [@Railly](https://github.com/Railly)! - Add `crafter signals mail` to draft, edit, preview, test and send the weekly launches email. Sending requires `--confirm` and the reviewed `--version`.

## 0.14.0

### Minor Changes

- [#301](https://github.com/crafter-station/crafter.run/pull/301) [`00f657f`](https://github.com/crafter-station/crafter.run/commit/00f657f8635d2448e883d3444f8d9b56c55b2109) Thanks [@Railly](https://github.com/Railly)! - Add support for zero-action `update` signals (`crafter signals send --ask update` without `--due`), the `UPDATES` inbox section, the `6 Updates` TUI tab, and updated `signals` skill guidance.

## 0.13.0

### Minor Changes

- [#299](https://github.com/crafter-station/crafter.run/pull/299) [`81edf0a`](https://github.com/crafter-station/crafter.run/commit/81edf0acfebc981a7927486746b5f61df89a87e9) Thanks [@Railly](https://github.com/Railly)! - Add `--teaser-days` to `crafter signals launches create|edit` and add `crafter signals launches settings` to read or update the shared default teaser window for Signals and LaunchCard.

## 0.12.0

### Minor Changes

- [#297](https://github.com/crafter-station/crafter.run/pull/297) [`5f33100`](https://github.com/crafter-station/crafter.run/commit/5f33100e0e3ed7a7b5aa6801102f7498121eaff5) Thanks [@Railly](https://github.com/Railly)! - Add `crafter signals launches` commands, interactive TUI `Lanzamientos` tab, and updated `signals` skill for LaunchCard and Luma coordination.

## 0.11.0

### Minor Changes

- [#294](https://github.com/crafter-station/crafter.run/pull/294) [`2101b8e`](https://github.com/crafter-station/crafter.run/commit/2101b8e535f42bc63d60402831f88325be5bf375) Thanks [@Railly](https://github.com/Railly)! - Add Crafter RSI automatic CLI error reporting, `crafter feedback` (and `crafter signals feedback`) subcommand with PII redaction and confirmation guard, and updated bundled skills.

## 0.10.0

### Minor Changes

- [#292](https://github.com/crafter-station/crafter.run/pull/292) [`a255f5e`](https://github.com/crafter-station/crafter.run/commit/a255f5e0d3c8fd75567f6d4ee4fa350eaaea8059) Thanks [@Railly](https://github.com/Railly)! - Add `crafter signals meetings` (`list`, `show`, `publish` with automatic Core notification) and `crafter signals inventory` (`list`, `show`, `verify`) commands and update the bundled `signals` agent skill.

## 0.9.1

### Patch Changes

- [#289](https://github.com/crafter-station/crafter.run/pull/289) [`358c419`](https://github.com/crafter-station/crafter.run/commit/358c41994565002c422a8cda9007d7e2d35d9f19) Thanks [@Railly](https://github.com/Railly)! - Add notification preference flags (`--email`, `--quiet-hours`, `--hide-preview`) to `crafter signals me`.

## 0.9.0

### Minor Changes

- [#287](https://github.com/crafter-station/crafter.run/pull/287) [`9d411b0`](https://github.com/crafter-station/crafter.run/commit/9d411b00b2e9cfcc545b9a681136d8f5827ce930) Thanks [@Railly](https://github.com/Railly)! - Add `crafter signals` CLI commands, interactive TUI powered by `tui`, and bundled `signals` agent skill for Crafter Station team coordination.

## 0.8.0

### Minor Changes

- [#207](https://github.com/crafter-station/crafter.run/pull/207) [`295fe6f`](https://github.com/crafter-station/crafter.run/commit/295fe6f8fbbb2f49b3dc68c439d29b6d7d6a5146) Thanks [@Railly](https://github.com/Railly)! - Add `crafter profile get` and `crafter profile update --file <path|-> [--confirm]` so coding agents can read and fill a member's profile from the terminal. Updates validate against the API contract, print a dry-run diff, and write only with `--confirm`. A bundled `profile` skill documents the flow. `crafter onboard` is unchanged.

## 0.7.2

### Patch Changes

- [#201](https://github.com/crafter-station/crafter.run/pull/201) [`2b2db0f`](https://github.com/crafter-station/crafter.run/commit/2b2db0f29d3231a84f462b7e797ca4dc4c2c8e12) Thanks [@Railly](https://github.com/Railly)! - The bundled ship skill explains that the `crafter-ship` GitHub topic turns each release of a public repo into a Ship update.

## 0.7.1

### Patch Changes

- [#198](https://github.com/crafter-station/crafter.run/pull/198) [`393cbb3`](https://github.com/crafter-station/crafter.run/commit/393cbb3012a528465b66543e837188bcba88fab9) Thanks [@Railly](https://github.com/Railly)! - One discovery stub, `crafter`, replaces `crafter-ship` and `crafter-changelog`; install it with `npx skills add crafter-station/crafter.run --skill crafter`.

## 0.7.0

### Minor Changes

- [#194](https://github.com/crafter-station/crafter.run/pull/194) [`0f1bcb2`](https://github.com/crafter-station/crafter.run/commit/0f1bcb2c0b00333dbc8f67ea28efa73f98f277f7) Thanks [@Railly](https://github.com/Railly)! - Add `crafter skills` to list and print the agent skills bundled with the installed CLI (`ship` and `changelog`), so agent instructions always match the CLI version.

### Patch Changes

- [#193](https://github.com/crafter-station/crafter.run/pull/193) [`add56bc`](https://github.com/crafter-station/crafter.run/commit/add56bc2c00359d09116f8acf1c7333ecc38937a) Thanks [@Railly](https://github.com/Railly)! - `crafter publish` explains when a first Ship goes to review instead of printing a public URL that does not exist yet.

## 0.6.0

### Minor Changes

- [#176](https://github.com/crafter-station/crafter.run/pull/176) [`61d99bc`](https://github.com/crafter-station/crafter.run/commit/61d99bc69864c2106a077ba7b05866043c7cf291) Thanks [@Railly](https://github.com/Railly)! - Add `crafter changelog new`, `check` and `submit`: scaffold a changelog entry, validate it offline, and open it as a pull request to crafter-station/crafter.run through the GitHub CLI, for members of the crafter-station organization.

## 0.5.2

### Patch Changes

- [`2956492`](https://github.com/crafter-station/crafter.run/commit/2956492c696efc5b39ff4379bc7a07bb7b0bec33) Thanks [@cuevaio](https://github.com/cuevaio)! - Open OAuth URLs on Windows without routing query-string ampersands through `cmd.exe`, which could truncate the authorization request before its client ID.

## 0.5.1

### Patch Changes

- [`7eff290`](https://github.com/crafter-station/crafter.run/commit/7eff290777414240e8e36e8b77e3988e495ffae4) Thanks [@cuevaio](https://github.com/cuevaio)! - Make CLI updates self-healing for OAuth login by always using Crafter's production OAuth application and ignoring stale or conflicting OAuth environment variables.

## 0.5.0

### Minor Changes

- [#65](https://github.com/crafter-station/crafter.run/pull/65) [`9952a34`](https://github.com/crafter-station/crafter.run/commit/9952a340e5efa068379a9f254a5bd2659795a3bf) Thanks [@camilocbarrera](https://github.com/camilocbarrera)! - Namespace the CLI's OAuth overrides as `CRAFTER_CLI_OAUTH_ISSUER` and `CRAFTER_CLI_OAUTH_CLIENT_ID`, which must now be set together, and stop reading the API's `CRAFTER_OAUTH_CLIENT_ID`. Sharing that variable name with the API silently pointed `crafter login` at an OAuth client the issuer had never registered, which failed with `invalid_client`. The four previous `CRAFTER_OAUTH_*` variables are replaced by the two above, and the endpoint URLs are derived from the issuer so the client and its issuer can no longer drift apart.

  Login now verifies the OAuth client before opening a browser. An unknown client reports an actionable terminal error naming the client, the issuer, and the fix, instead of leaving raw `invalid_client` JSON on the sign-in page.

## 0.4.3

### Patch Changes

- [#62](https://github.com/crafter-station/crafter.run/pull/62) [`5bcfde1`](https://github.com/crafter-station/crafter.run/commit/5bcfde103900f9f82ed6be9bf1306d48f90acd37) Thanks [@shiarauzo](https://github.com/shiarauzo)! - Document optional origin and based-in location fields for `crafter onboard`.

## 0.4.2

### Patch Changes

- [#59](https://github.com/crafter-station/crafter.run/pull/59) [`5e7e7bc`](https://github.com/crafter-station/crafter.run/commit/5e7e7bcf5135517b88affdc70ebe49516613f8a4) Thanks [@cuevaio](https://github.com/cuevaio)! - Fail Windows login when credential storage reports an error or cannot read back the saved OAuth credentials.

## 0.4.1

### Patch Changes

- [#57](https://github.com/crafter-station/crafter.run/pull/57) [`fbf37e6`](https://github.com/crafter-station/crafter.run/commit/fbf37e676c280b6cb48e00718987ceefb4dc2394) Thanks [@cuevaio](https://github.com/cuevaio)! - Load Windows Runtime credential types before saving OAuth credentials so login works consistently in Windows PowerShell.

## 0.4.0

### Minor Changes

- [#55](https://github.com/crafter-station/crafter.run/pull/55) [`88b9f83`](https://github.com/crafter-station/crafter.run/commit/88b9f83c9415e4bf3916f39fddd633c297fd1c7e) Thanks [@cuevaio](https://github.com/cuevaio)! - Add `crafter edit` for updating the metadata of an existing published Ship with revision conflict protection.

### Patch Changes

- [#55](https://github.com/crafter-station/crafter.run/pull/55) [`88b9f83`](https://github.com/crafter-station/crafter.run/commit/88b9f83c9415e4bf3916f39fddd633c297fd1c7e) Thanks [@cuevaio](https://github.com/cuevaio)! - Prevent OAuth login from agent command runners that can terminate the localhost callback server before browser authorization completes.

## 0.3.2

### Patch Changes

- [`eca6af1`](https://github.com/crafter-station/crafter.run/commit/eca6af1e0b19a21d2859bc01280b2685fc2de1bb) Thanks [@cuevaio](https://github.com/cuevaio)! - Fix OAuth logout revocation and make invalid OAuth client configuration actionable.

## 0.3.1

### Patch Changes

- [#41](https://github.com/crafter-station/crafter.run/pull/41) [`3a59678`](https://github.com/crafter-station/crafter.run/commit/3a596786fb45ab2b1aea5ce5f9d43cff7788a527) Thanks [@camilocbarrera](https://github.com/camilocbarrera)! - Add `crafter version` (also `--version` and `-v`) so agents and scripts can verify which release is installed before relying on newer commands.

## 0.3.0

### Minor Changes

- [#39](https://github.com/crafter-station/crafter.run/pull/39) [`186e546`](https://github.com/crafter-station/crafter.run/commit/186e54642bd56cc16268e2801402ecef526c0511) Thanks [@camilocbarrera](https://github.com/camilocbarrera)! - Add agent-friendly onboarding: `crafter onboard --file <json-file> --confirm` creates or updates a Crafter profile from the terminal, and `crafter handle <handle>` checks handle availability before you claim one.

## 0.2.0

### Minor Changes

- Add the `crafter update` command for publishing updates to existing Ships.

## 0.1.3

### Patch Changes

- [`2e0c886`](https://github.com/crafter-station/crafter.run/commit/2e0c886f663385a1c7fe4555af8901053263143c) Thanks [@cuevaio](https://github.com/cuevaio)! - Store OAuth credentials in macOS Keychain without interactive password prompts.

## 0.1.2

### Patch Changes

- [`fc89e7c`](https://github.com/crafter-station/crafter.run/commit/fc89e7cc96c6def1aafc2f4e00b15888a40e5cec) Thanks [@cuevaio](https://github.com/cuevaio)! - Authenticate CLI users against the production Crafter Clerk instance.

## 0.1.1

### Patch Changes

- [`da8421e`](https://github.com/crafter-station/crafter.run/commit/da8421ea84c8f447137ef5842c4a89f6147f425a) Thanks [@cuevaio](https://github.com/cuevaio)! - Run the installed CLI on Node.js 18 or newer without requiring Bun.

## 0.1.0

### Minor Changes

- [`ae19454`](https://github.com/crafter-station/crafter.run/commit/ae1945465c13733c701be8929a8c3ae98c1b2f21) Thanks [@cuevaio](https://github.com/cuevaio)! - Initial public release of the Crafter Ships CLI with OAuth PKCE authentication, safe project metadata inference, draft creation, and revision-bound publishing.
