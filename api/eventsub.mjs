import { dispatch } from '../server/router.mjs';
export default { fetch(request) { return dispatch(request,'eventsub'); } };
