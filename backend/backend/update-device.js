require("dotenv").config();
const { DynamoDBClient } = require("@aws-sdk/client-dynamodb");
const { DynamoDBDocumentClient, ScanCommand, UpdateCommand } = require("@aws-sdk/lib-dynamodb");

const db = DynamoDBDocumentClient.from(new DynamoDBClient({
  region: process.env.AWS_REGION,
  credentials: { accessKeyId: process.env.AWS_ACCESS_KEY_ID, secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY },
}));

async function run() {
  const { Items } = await db.send(new ScanCommand({ TableName: process.env.USERS_TABLE }));
  for (const user of Items) {
    await db.send(new UpdateCommand({
      TableName: process.env.USERS_TABLE,
      Key: { email: user.email },
      UpdateExpression: "SET device_id = :did",
      ExpressionAttributeValues: { ":did": "ESP32_01" },
    }));
    console.log(`Updated ${user.email} → ESP32_01`);
  }
}

run().catch((e) => { console.error("error", e.message); process.exit(1); });
