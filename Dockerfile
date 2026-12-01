FROM node:22-alpine AS builder
WORKDIR /app
ARG VITE_DEMO_MODE
ARG VITE_SUPABASE_URL
ARG VITE_SUPABASE_ANON_KEY
ARG VITE_GOOGLE_AUTH
ARG VITE_GOOGLE_CLIENT_ID
ENV VITE_GOOGLE_AUTH=$VITE_GOOGLE_AUTH
ENV VITE_GOOGLE_CLIENT_ID=$VITE_GOOGLE_CLIENT_ID
ENV VITE_DEMO_MODE=$VITE_DEMO_MODE
ENV VITE_SUPABASE_URL=$VITE_SUPABASE_URL
ENV VITE_SUPABASE_ANON_KEY=$VITE_SUPABASE_ANON_KEY
COPY package*.json ./
RUN npm ci
COPY . .
# A failing test or type error stops the build, and Railway keeps the running deploy online.
# The tests expect the default flags (Google off, no Supabase), not the production build args.
RUN VITE_GOOGLE_AUTH= VITE_GOOGLE_CLIENT_ID= VITE_DEMO_MODE= VITE_SUPABASE_URL= VITE_SUPABASE_ANON_KEY= npm run test:run
RUN npm run build
# The build must have produced the app itself, not an empty dist/.
RUN test -s dist/index.html

FROM node:22-alpine
ENV NODE_ENV=production
WORKDIR /app
# Files stay owned by root, so the node user can read but not change them.
COPY --from=builder /app/dist ./dist
COPY package.json server.js ./
USER node
EXPOSE 3000
CMD ["node", "server.js"]
