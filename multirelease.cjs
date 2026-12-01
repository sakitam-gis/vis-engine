import('@anolilab/multi-semantic-release')
  .then(({ default: multirelease }) =>
    multirelease([
      `${__dirname}/adapters/mapbox/package.json`,
      `${__dirname}/adapters/maptalks/package.json`,
    ]),
  )
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
