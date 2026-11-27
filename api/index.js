import {createPostgresRepository} from '../server/repository.js';
import {createHandler} from '../server/handler.js';
import {explainQuestion} from '../server/assistant.js';
import {getGuidance} from '../server/guidance.js';

export default createHandler({repository: createPostgresRepository(), assistant: process.env.AI_HELP_ENABLED === 'true' ? explainQuestion : null, guidance: getGuidance});
