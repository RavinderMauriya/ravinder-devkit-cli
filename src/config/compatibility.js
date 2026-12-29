/**
 * Centralized Node engine and verified dependency compatibility catalogue.
 * Versions listed here were checked against npm registry metadata.
 */
export const compatibility = Object.freeze({
  node: {
    minimum: ">=20.0.0",
    frontendVite8Minimum: "^20.19.0 || >=22.12.0",
    backendMongooseMinimum: ">=20.19.0",
    backendMvcMongooseMinimum: ">=20.19.0",
    backendPrisma7Minimum: "^20.19.0 || ^22.12.0 || >=24.0.0",
    backendPrisma8Minimum: "^22.18.0 || ^24.11.0 || >=26.0.0",
  },
  packages: {
    express: {
      packageName: "express",
      version: "5.3.0",
      engines: { node: ">= 18" },
      testedVersions: ["5.3.0"],
    },
    mongoose: {
      packageName: "mongoose",
      version: "9.13.6",
      engines: { node: ">=20.19.0" },
      testedVersions: ["9.13.6"],
    },
    dotenv: {
      packageName: "dotenv",
      version: "18.0.10",
      engines: { node: ">=12" },
      testedVersions: ["18.0.10"],
    },
    cors: {
      packageName: "cors",
      version: "2.8.6",
      engines: { node: ">= 0.10" },
      testedVersions: ["2.8.6"],
    },
    typesCors: {
      packageName: "@types/cors",
      version: "2.8.19",
      dependencies: { "@types/node": "*" },
      testedVersions: ["2.8.19"],
    },
    pg: {
      packageName: "pg",
      version: "8.23.1",
      engines: { node: ">= 16.0.0" },
      testedVersions: ["8.23.1"],
    },
    typesPg: {
      packageName: "@types/pg",
      version: "8.23.1",
      testedVersions: ["8.23.1"],
    },
    temporalPolyfill: {
      packageName: "temporal-polyfill",
      version: "1.0.9",
      testedVersions: ["1.0.9"],
    },
    typescript: {
      packageName: "typescript",
      version: "6.0.3",
      engines: { node: ">=14.17" },
      testedVersions: ["6.0.3"],
    },
    tsx: {
      packageName: "tsx",
      version: "4.23.16",
      engines: { node: ">=18.0.0" },
      testedVersions: ["4.23.16"],
    },
    typesExpress: {
      packageName: "@types/express",
      version: "5.0.6",
      testedVersions: ["5.0.6"],
    },
    typesNode: {
      packageName: "@types/node",
      version: "26.6.12",
      testedVersions: ["26.6.12"],
    },
    prisma7: {
      packageName: "prisma",
      version: "7.10.1",
      engines: { node: "^20.19 || ^22.12 || >=24.0" },
      testedVersions: ["7.10.1"],
    },
    prismaClient7: {
      packageName: "@prisma/client",
      version: "7.10.1",
      engines: { node: "^20.19 || ^22.12 || >=24.0" },
      peerDependencies: { typescript: ">=5.4.0" },
      testedVersions: ["7.10.1"],
    },
    prismaAdapterPg7: {
      packageName: "@prisma/adapter-pg",
      version: "7.10.1",
      testedVersions: ["7.10.1"],
    },
    prisma8: {
      packageName: "prisma",
      version: "8.0.1",
      engines: { node: "^22.18.0 || ^24.11.0 || >=26.0.0" },
      testedVersions: ["8.0.1"],
    },
    ormPostgres8: {
      packageName: "@prisma/orm-postgres",
      version: "8.0.1",
      peerDependencies: { typescript: ">=5.9" },
      testedVersions: ["8.0.1"],
    },
    ormFramework8: {
      packageName: "@prisma/orm-framework",
      version: "8.0.1",
      testedVersions: ["8.0.1"],
    },
    ormFamilySql8: {
      packageName: "@prisma/orm-family-sql",
      version: "8.0.1",
      testedVersions: ["8.0.1"],
    },
    ormTargetPostgres8: {
      packageName: "@prisma/orm-target-postgres",
      version: "8.0.1",
      testedVersions: ["8.0.1"],
    },
    ormToolchain8: {
      packageName: "@prisma/orm-toolchain",
      version: "8.0.1",
      testedVersions: ["8.0.1"],
    },
    react: {
      packageName: "react",
      version: "19.3.1",
      engines: { node: ">=0.10.0" },
      testedVersions: ["19.3.1"],
    },
    reactDom: {
      packageName: "react-dom",
      version: "19.3.1",
      peerDependencies: { react: "^19.3.1" },
      testedVersions: ["19.3.1"],
    },
    vite: {
      packageName: "vite",
      version: "8.4.6",
      engines: { node: "^20.19.0 || >=22.12.0" },
      testedVersions: ["8.4.6"],
    },
    vitejsPluginReact: {
      packageName: "@vitejs/plugin-react",
      version: "6.4.0",
      engines: { node: "^20.19.0 || >=22.12.0" },
      peerDependencies: { vite: "^8.0.0" },
      testedVersions: ["6.4.0"],
    },
    tailwindcss: {
      packageName: "tailwindcss",
      version: "4.3.5",
      testedVersions: ["4.3.5"],
    },
    tailwindcssVite: {
      packageName: "@tailwindcss/vite",
      version: "4.3.5",
      peerDependencies: { vite: "^5.2.0 || ^6 || ^7 || ^8" },
      testedVersions: ["4.3.5"],
    },
    reactRouterDom: {
      packageName: "react-router-dom",
      version: "7.18.8",
      engines: { node: ">=20.0.0" },
      peerDependencies: { react: ">=18", "react-dom": ">=18" },
      testedVersions: ["7.18.8"],
    },
    axios: {
      packageName: "axios",
      version: "1.23.0",
      testedVersions: ["1.23.0"],
    },
    reduxToolkit: {
      packageName: "@reduxjs/toolkit",
      version: "2.17.0",
      peerDependencies: {
        react: "^16.9.0 || ^17.0.0 || ^18 || ^19",
        "react-redux": "^7.2.1 || ^8.1.3 || ^9.0.0",
      },
      testedVersions: ["2.17.0"],
    },
    reactRedux: {
      packageName: "react-redux",
      version: "9.3.3",
      peerDependencies: {
        react: "^18.0 || ^19",
      },
      testedVersions: ["9.3.3"],
    },
    typesReact: {
      packageName: "@types/react",
      version: "19.3.4",
      dependencies: { csstype: "^3.2.2" },
      testedVersions: ["19.3.4"],
    },
    typesReactDom: {
      packageName: "@types/react-dom",
      version: "19.3.0",
      peerDependencies: { "@types/react": "^19.3.0" },
      testedVersions: ["19.3.0"],
    },
  },
});
