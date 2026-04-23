# MongoDB Production Migration Guide

## Overview
This application has been migrated from SQLite to MongoDB for production use. This guide provides instructions for setting up MongoDB and deploying the application.

## Why MongoDB for Production?

- ✅ **Scalability**: MongoDB handles large-scale data efficiently
- ✅ **Cloud-Native**: MongoDB Atlas provides managed database services
- ✅ **Flexibility**: Schema-less design allows easy schema evolution
- ✅ **High Availability**: Built-in replication and automatic failover
- ✅ **Security**: Enterprise-grade security features
- ✅ **Performance**: Optimized indexing and aggregation pipelines

## Prerequisites

- Node.js 14+ installed
- npm package manager
- MongoDB Atlas account (free tier available)
- Gmail account with App Password configured

## Step 1: Create MongoDB Atlas Cluster

### Quick Start (Free Tier)

1. Go to [MongoDB Atlas](https://www.mongodb.com/cloud/atlas)
2. Sign up or log in to your account
3. Create a new project (or use existing)
4. Click "Build a Database"
5. Select "M0 Shared" (Free tier, 512 MB storage)
6. Choose your cloud provider and region (us-east-1 recommended)
7. Click "Create Cluster"

### Configure Database Security

1. Navigate to "Database Access" in the left sidebar
2. Click "Add New Database User"
   - Username: Choose a strong username
   - Password: Generate a strong password
   - Database User Privileges: Atlas Admin (for setup)
3. Click "Add User"

### Configure Network Access

1. Navigate to "Network Access" in the left sidebar
2. Click "Add IP Address"
3. Choose "Allow access from anywhere" (0.0.0.0/0)
   - For production, restrict to your application server IP
4. Click "Confirm"

## Step 2: Get Connection String

1. In MongoDB Atlas, click "Databases" in the left sidebar
2. Click "Connect" on your cluster
3. Choose "Drivers"
4. Select "Node.js" and version 4.1 or later
5. Copy the connection string shown

**Connection String Format:**
```
mongodb+srv://username:password@clustername.xyz.mongodb.net/database-name?retryWrites=true&w=majority
```

## Step 3: Update Environment Variables

1. Copy `.env.example` to `.env`:
```bash
cp .env.example .env
```

2. Edit `.env` and update these variables:

```env
# REQUIRED - MongoDB URI from Step 2
MONGODB_URI=mongodb+srv://username:password@your-cluster.mongodb.net/otp-auth-db?retryWrites=true&w=majority

# Security - Generate with: node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
JWT_SECRET=your-generated-64-char-hex-string

# Email - Configure Gmail App Password
GMAIL_USER=your-email@gmail.com
GMAIL_APP_PASSWORD=xxxx xxxx xxxx xxxx

# Environment
NODE_ENV=production
PORT=3000
```

## Step 4: Install Dependencies

```bash
# Remove old SQLite dependency, install MongoDB dependency
npm install

# If npm install fails, try:
npm ci
```

## Step 5: Verify MongoDB Connection

Run the application in development to verify MongoDB connection:

```bash
npm run dev
```

You should see in the console:
```
✅ MongoDB connected successfully
```

**Success! Your application is now using MongoDB.**

## Deployment

### Deploy to Cloud Platforms

#### Heroku
```bash
# Install Heroku CLI
# Login
heroku login

# Create app
heroku create your-app-name

# Set environment variables
heroku config:set MONGODB_URI=mongodb+srv://...
heroku config:set JWT_SECRET=...
heroku config:set GMAIL_USER=...
heroku config:set GMAIL_APP_PASSWORD=...

# Deploy
git push heroku main
```

#### Railway
```bash
# Connect MongoDB service in Railway dashboard
# Set environment variables in Railway project settings
# Deploy using GitHub integration or railway CLI
```

#### Azure App Service
```bash
# Create App Service
az appservice plan create --name MyPlan --resource-group MyRG --sku B1 --is-linux

# Deploy
az webapp deployment source config-zip \
  --resource-group MyRG \
  --name MyAppName \
  --src deploy.zip
```

### Docker Deployment

Create a `Dockerfile`:
```dockerfile
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production
COPY server ./server
COPY public ./public
ENV NODE_ENV=production
EXPOSE 3000
CMD ["npm", "start"]
```

Deploy with:
```bash
docker build -t otp-auth .
docker run -e MONGODB_URI=<your-uri> -p 3000:3000 otp-auth
```

## Database Indexing

MongoDB automatically creates indexes defined in the models. The following indexes are created for performance:

- **Users**: Email (unique)
- **OTPs**: Email, expiry date (with TTL auto-delete)
- **Sessions**: User ID, token ID, expiry date (with TTL auto-delete)
- **LoginHistory**: Email and user ID
- **RateLimit**: Identifier and action (unique combined index)

## Data Migration from SQLite (if needed)

To migrate existing SQLite data to MongoDB:

```bash
node scripts/migrate-sqlite-to-mongodb.js
```

## Monitoring & Maintenance

### Monitor MongoDB Atlas

1. Go to MongoDB Atlas Dashboard
2. Check "Deployment" → "Performance" for metrics
3. Monitor storage usage and latency
4. Set up alerts for critical thresholds

### Backup Strategy

MongoDB Atlas automatically creates daily backups. For production:
- Enable 30-day backup retention
- Configure backup snapshots
- Test restore procedures regularly

## Troubleshooting

### Connection Issues

```
Error: connect ENOTFOUND clustername.mongodb.net
```
- Verify MONGODB_URI is correctly set
- Check network access whitelist in Atlas
- Verify username/password are URL-encoded

### Authentication Failed

```
Error: Authentication failed
```
- Double-check MongoDB username and password
- Verify user has "Atlas Admin" privileges (initially)
- Check if special characters are properly escaped

### Rate Limiting Issues

```
Error: MongoError: E11000 duplicate key error
```
- Check rate_limits collection in MongoDB Atlas
- May occur if multiple instances of the app are running
- Solution: Clear rate_limits collection and restart

## Security Checklist

- [ ] Strong JWT_SECRET (minimum 64 characters)
- [ ] Network access restricted to application servers only
- [ ] Database user has minimal required privileges (not Admin for production)
- [ ] HTTPS enabled on application
- [ ] CORS configured for your domain only
- [ ] Regular backups verified
- [ ] IP whitelist only includes production servers
- [ ] Monitor failed login attempts
- [ ] Enable encryption at rest (paid Atlas tier)

## Performance Tuning

### For High Traffic

1. **Scale MongoDB**:
   - Upgrade cluster tier (M2, M10, M20, etc.)
   - Enable auto-scaling

2. **Enable Connection Pooling**:
   The Mongoose driver includes connection pooling by default.

3. **Add Read Replicas**:
   - Create secondary replicas
   - Use read preference: `secondaryPreferred`

## Next Steps

1. Test the application thoroughly in staging
2. Set up monitoring and alerts
3. Plan backup and disaster recovery
4. Train team on MongoDB operations
5. Document your deployment procedure

## Support & Resources

- [MongoDB Atlas Documentation](https://docs.atlas.mongodb.com/)
- [Mongoose Documentation](https://mongoosejs.com/)
- [MongoDB Performance Best Practices](https://docs.mongodb.com/manual/administration/analyzing-mongodb-performance/)

---

**Application is now production-ready with MongoDB!**
