import assert from "node:assert/strict";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  HandyAppIcon,
  HandyLogo,
  TenFourNumericWordmark,
  TenFourWordmark,
} from "./HandyMark";

const nameLockup = renderToStaticMarkup(
  <HandyLogo iconSize={26} wordmark="name" />,
);
assert.match(nameLockup, /aria-label="Ten-Four"/);
assert.match(nameLockup, /viewBox="0 0 61 8"/);

const numericLockup = renderToStaticMarkup(
  <HandyLogo iconSize={52} wordmark="numeric" />,
);
assert.match(numericLockup, /viewBox="0 0 49 16"/);
assert.match(numericLockup, /fill="var\(--color-tally\)"/);

const numericWordmark = renderToStaticMarkup(
  <TenFourNumericWordmark height={16} />,
);
assert.match(numericWordmark, /width="49"/);

const nameWordmark = renderToStaticMarkup(<TenFourWordmark height={8} />);
assert.match(nameWordmark, /width="61"/);

const appIcon = renderToStaticMarkup(<HandyAppIcon size={64} />);
assert.match(appIcon, /<img src="[^"]*app-icon[^"]*\.png"/);
assert.match(appIcon, /width="64" height="64"/);
assert.match(
  appIcon,
  /alt=""/,
  "the lockup already says Ten-Four, so the picture adds no second name",
);

console.log("HandyMark: all assertions passed");
