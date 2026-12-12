/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as auth from "../auth.js";
import type * as friends from "../friends.js";
import type * as game from "../game.js";
import type * as games from "../games.js";
import type * as http from "../http.js";
import type * as lib_deck from "../lib/deck.js";
import type * as lib_melds from "../lib/melds.js";
import type * as lib_rounds from "../lib/rounds.js";
import type * as lib_turnMessage from "../lib/turnMessage.js";
import type * as push from "../push.js";
import type * as pushSend from "../pushSend.js";
import type * as rooms from "../rooms.js";
import type * as users from "../users.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  auth: typeof auth;
  friends: typeof friends;
  game: typeof game;
  games: typeof games;
  http: typeof http;
  "lib/deck": typeof lib_deck;
  "lib/melds": typeof lib_melds;
  "lib/rounds": typeof lib_rounds;
  "lib/turnMessage": typeof lib_turnMessage;
  push: typeof push;
  pushSend: typeof pushSend;
  rooms: typeof rooms;
  users: typeof users;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {};
