# Security policy

Striotype is a static site. It has no server, accounts or stored data, and designs are processed only in the visitor's browser.

## Reporting a vulnerability

Please report vulnerabilities privately through [GitHub's security advisory form](https://github.com/itsmikeandre/striotype/security/advisories/new), not in a public issue. Include the steps to reproduce the problem, the browser and version, and what an attacker could do.

Reports of particular interest:

- Barcode data leaving the browser, or being stored, by any route.
- Data or settings that inject markup or script into the page or an exported SVG.
- A design file, font or picture that does anything other than open or be refused.
- Anything that makes an export encode something other than what the interface shows.

This is a personal open-source project, so responses are best effort.

## Supported versions

Fixes are made to the latest version on `main`.
