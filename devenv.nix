{
  pkgs,
  lib,
  config,
  inputs,
  ...
}:

{
  languages.javascript = {
    enable = true;
    npm.enable = true;
  };

  enterShell = ''
    npm ci
  '';

  git-hooks.hooks = {
    shellcheck.enable = true;
    end-of-file-fixer.enable = true;
    prettier.enable = true;
    eslint.enable = true;
    action-validator.enable = true;
  };
}
