from aiokafka import AIOKafkaProducer
import json
import asyncio

KAFKA_BOOTSTRAP_SERVERS = "localhost:9092"
TOPIC_NAME = "movie_logs"

async def send_event(event_data):
    producer = AIOKafkaProducer(
        bootstrap_servers=KAFKA_BOOTSTRAP_SERVERS,
        value_serializer=lambda v: json.dumps(v).encode('utf-8')
    )
    await producer.start()
    try:
        await producer.send_and_wait(TOPIC_NAME, event_data)
        print(f"Événement envoyé à Kafka : {event_data}")
    finally:
        await producer.stop()
