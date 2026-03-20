const express = require('express');
const fs = require('fs');
const path = require('path');

// Initialize Express app
const app = express();

// Define port. If Railway sets process.env.PORT it will be used automatically.
const PORT = process.env.PORT || 3000;

// JSON parsing middleware. Allows us to read JSON payloads from requests.
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve static files from the public folder
app.use(express.static(path.join(__dirname, 'public')));

// Path to the JSON file that stores all posts
const POSTS_FILE = path.join(__dirname, 'posts.json');

// Paths for users and site configuration
const USERS_FILE = path.join(__dirname, 'users.json');
const CONFIG_FILE = path.join(__dirname, 'config.json');

/**
 * Read posts from the JSON file. If the file doesn't exist or is invalid,
 * it safely returns an empty array instead of throwing an error.
 *
 * @returns {Array<Object>} Array of post objects
 */
function readPosts() {
  try {
    const data = fs.readFileSync(POSTS_FILE, 'utf8');
    const parsed = JSON.parse(data);
    return Array.isArray(parsed) ? parsed : [];
  } catch (err) {
    // File might not exist on first run; return empty list
    return [];
  }
}

/**
 * Persist posts to the JSON file. Writes synchronously to ensure that
 * subsequent reads get consistent data.
 *
 * @param {Array<Object>} posts Array of posts to write
 */
function writePosts(posts) {
  fs.writeFileSync(POSTS_FILE, JSON.stringify(posts, null, 2));
}

/**
 * Read users from users.json. Returns an array of user objects.
 */
function readUsers() {
  try {
    const data = fs.readFileSync(USERS_FILE, 'utf8');
    const parsed = JSON.parse(data);
    return Array.isArray(parsed) ? parsed : [];
  } catch (err) {
    return [];
  }
}

/**
 * Persist users to users.json.
 * @param {Array<Object>} users
 */
function writeUsers(users) {
  fs.writeFileSync(USERS_FILE, JSON.stringify(users, null, 2));
}

/**
 * Read site configuration from config.json. Returns an object with
 * default values if the file doesn't exist.
 */
function readConfig() {
  try {
    const data = fs.readFileSync(CONFIG_FILE, 'utf8');
    return JSON.parse(data);
  } catch (err) {
    return {};
  }
}

/**
 * Write site configuration to config.json.
 * @param {Object} config
 */
function writeConfig(config) {
  fs.writeFileSync(CONFIG_FILE, JSON.stringify(config, null, 2));
}

/**
 * GET /api/posts
 * Returns all posts stored in posts.json. Posts are returned in the
 * order they were created (oldest first). The client can choose to
 * reverse this order when displaying.
 */
app.get('/api/posts', (_req, res) => {
  const posts = readPosts();
  res.json(posts);
});

/**
 * POST /api/posts
 * Expects a JSON body containing {title, content, image, author, password}. A
 * post will only be created if the provided password matches the expected
 * administrative password. Title and content are required; image and
 * author are optional.
 */
app.post('/api/posts', (req, res) => {
  const { title, content, image, author, password } = req.body;
  // Validate against any registered admin
  const users = readUsers();
  const valid = users.some((u) => u.password === password);
  if (!valid) {
    return res.status(401).json({ message: 'Senha incorreta' });
  }
  // Validate required fields
  if (!title || !content) {
    return res.status(400).json({ message: 'Título e texto são obrigatórios' });
  }
  // Read existing posts, append new post and write back
  const posts = readPosts();
  const newPost = {
    id: Date.now(),
    title: title.trim(),
    content: content.trim(),
    image: image ? image.trim() : '',
    author: author && author.trim() ? author.trim() : 'TP',
    date: new Date().toISOString(),
  };
  posts.push(newPost);
  writePosts(posts);
  res.json(newPost);
});

/**
 * DELETE /api/posts/:id
 * Removes a post with the specified ID if the correct password is provided.
 * The password should be passed as a query parameter for simplicity.
 */
app.delete('/api/posts/:id', (req, res) => {
  const id = parseInt(req.params.id, 10);
  const { password } = req.query;
  const users = readUsers();
  const valid = users.some((u) => u.password === password);
  if (!valid) {
    return res.status(401).json({ message: 'Senha incorreta' });
  }
  let posts = readPosts();
  const index = posts.findIndex((post) => post.id === id);
  if (index === -1) {
    return res.status(404).json({ message: 'Post não encontrado' });
  }
  // Remove the post and persist changes
  posts.splice(index, 1);
  writePosts(posts);
  res.json({ message: 'Post excluído' });
});

/**
 * POST /api/register
 * Registers a new administrator. Expects { username, password } in the body.
 */
app.post('/api/register', (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) {
    return res.status(400).json({ message: 'Usuário e senha são obrigatórios' });
  }
  const users = readUsers();
  const exists = users.some((u) => u.username === username);
  if (exists) {
    return res.status(409).json({ message: 'Usuário já existe' });
  }
  users.push({ username: username.trim(), password: password.trim() });
  writeUsers(users);
  res.json({ message: 'Administrador registrado com sucesso' });
});

/**
 * POST /api/login
 * Authenticates an administrator. Expects { username, password } in the body.
 */
app.post('/api/login', (req, res) => {
  const { username, password } = req.body;
  const users = readUsers();
  const valid = users.some((u) => u.username === username && u.password === password);
  if (!valid) {
    return res.status(401).json({ message: 'Usuário ou senha incorretos' });
  }
  res.json({ message: 'Login bem-sucedido' });
});

/**
 * GET /api/users
 * Returns a list of registered admin usernames. Passwords are never returned.
 */
app.get('/api/users', (_req, res) => {
  const users = readUsers();
  res.json(users.map((u) => ({ username: u.username })));
});

/**
 * GET /api/config
 * Returns the current site configuration.
 */
app.get('/api/config', (_req, res) => {
  const config = readConfig();
  res.json(config);
});

/**
 * POST /api/config
 * Updates site configuration. Requires "password" field in body to
 * authenticate. Expects { config, password } where config is the new
 * configuration object.
 */
app.post('/api/config', (req, res) => {
  const { config, password } = req.body;
  if (!config || typeof config !== 'object') {
    return res.status(400).json({ message: 'Configuração inválida' });
  }
  const users = readUsers();
  const valid = users.some((u) => u.password === password);
  if (!valid) {
    return res.status(401).json({ message: 'Senha incorreta' });
  }
  writeConfig(config);
  res.json({ message: 'Configuração atualizada com sucesso' });
});

// Start server
app.listen(PORT, () => {
  console.log(`Servidor rodando na porta ${PORT}`);
});
