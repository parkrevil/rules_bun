// Bundled by :bundle (feature 008, LD-3): b comes from this directory's bun.lock, which has
// configVersion 0 (hoisted installs); bun_build lays it out as Bun's isolated install does.

import b from "b";

export const value = `${b.name}@${b.version}`;
