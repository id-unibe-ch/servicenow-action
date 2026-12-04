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
    actionlint.enable = true;
    shellcheck.enable = true;
    end-of-file-fixer.enable = true;
    prettier.enable = true;
    eslint.enable = true;
    action-validator.enable = true;
    yamllint = {
      enable = true;
      settings = {
        configPath = ".yaml-lint.yml";
        strict = false;
      };
    };
    markdownlint = {
      enable = true;
      entry = "${pkgs.markdownlint-cli}/bin/markdownlint -c .markdown-lint.yml";
    };
    dotenv-linter = {
      enable = true;
      entry = "${pkgs.dotenv-linter}/bin/dotenv-linter check";
      files = "(^|/)\\.env\\.example$";
    };
  };
}
