module.exports = {
  ci: {
    collect: {
      staticDistDir: "./dist",
      url: ["http://127.0.0.1/login/", "http://127.0.0.1/register/"],
      numberOfRuns: 3,
      settings: { onlyCategories: ["performance", "accessibility"] },
    },
    assert: {
      assertions: {
        "categories:performance": ["error", { minScore: 0.8, aggregationMethod: "median" }],
        "categories:accessibility": ["warn", { minScore: 0.9, aggregationMethod: "median" }],
        "largest-contentful-paint": ["warn", { maxNumericValue: 2500, aggregationMethod: "median" }],
        "cumulative-layout-shift": ["warn", { maxNumericValue: 0.1, aggregationMethod: "median" }],
      },
    },
  },
};
