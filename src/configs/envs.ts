import enforceEnv from 'envil';

const envs = () => {
  const envVariables = ['DB_NAME', 'DB_URI', 'RPC_URL', 'WAGENT_SECRET', 'NODE_ENV'];

  return enforceEnv(envVariables, { returnValues: true });
};
export default envs;
